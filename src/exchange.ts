import { active, uid, type Work, type Stock } from './workspace.ts'
import {
  amount,
  currency,
  products,
  ledger,
  movements,
  terms,
  packFor,
  balance,
  bill,
  reconcile,
  validDate,
  type Material,
  type Quote,
} from './purchasing.ts'
export const materialHeads = [
  'SKU',
  'Material',
  'Unit',
  'Required',
  'Allowance',
  'Usable',
  'Net need',
  'Order unit',
  'Size',
  'Order qty',
  'Surplus',
  'Price per',
  'Price',
  'Date',
  'Supplier',
  'Subtotal',
  'Currency',
  'Contributors',
]
export function materialRow(r: Material, iso: string) {
  return [
    r.key,
    r.label,
    r.unit,
    r.missing ? 'Incomplete' : r.needed,
    r.allowance ?? '',
    r.available,
    r.missing ? '' : r.buy,
    r.order,
    r.size ?? '',
    r.missing ? '' : (r.count ?? ''),
    r.missing ? '' : (r.surplus ?? ''),
    r.basis,
    r.price ?? '',
    r.date,
    r.supplier,
    r.cost ?? '',
    iso,
    r.sources
      .map((s) => s.title + ' · ' + s.item + '/' + s.part + ' ' + s.map.join(','))
      .join(' | '),
  ]
}
export function amounts(p: Work) {
  return bill(p).lines.map((r) => materialRow(r, currency(p)))
}
export const closeHeads = [
  'SKU',
  'Unit',
  'Approved need',
  'Planned purchase',
  'Actual purchase',
  'Planned cost',
  'Receipt cost',
  'Issued',
  'Returned',
  'Net use',
  'Use variance',
  'Cost variance',
]
export const closeRows = (
  p: Work,
  a = p.job.approvals?.filter((v) => v.layout === p.job.active).at(-1),
  moves = movements(p),
) =>
  reconcile(p, a, moves).map((r) => [
    r.sku,
    r.unit,
    r.target,
    r.ordered,
    r.purchased,
    r.plannedCost,
    r.cost,
    r.issued,
    r.returned,
    r.used,
    r.variance,
    r.costVariance,
  ])

export type Kind = 'Stock' | 'Quotes'
export type Cell = string | number
export type Table = Cell[][]
export const limits = { bytes: 4 * 1024 ** 2, rows: 2000, columns: 40, cell: 4096 }
export const headers = {
  Stock: ['SKU', 'Source label', 'Unit', 'Quantity', 'Pack size'],
  Quotes: [
    'SKU',
    'Source label',
    'Unit',
    'Pack size',
    'Quote basis',
    'Currency',
    'Supplier',
    'Quote date',
    'Price',
  ],
}
export function sheets(p: Work): Record<string, Table> {
  const l = active(p),
    j = p.job,
    list = products(p)
  const { iso, lines, checks, subtotal, ready } = bill(p)
  const a = j.approvals?.filter((v) => v.layout === l.id).at(-1)
  const meta = [
    'Pipes v1',
    p.name,
    'Project ID',
    p.id,
    'Layout',
    l.name,
    'Layout ID',
    l.id,
    'Revision',
    l.rev,
    'Currency',
    iso,
    'Inventory ID',
    j.stock.id,
    'Priced subtotal',
    subtotal,
    ready ? 'Ready' : 'Draft',
  ]
  const rows = lines.map((r) => materialRow(r, iso))
  const keys = new Set([...j.stock.rows.map((r) => r.sku), ...ledger(p).map((m) => m.sku)])
  const stock: Table = j.stock.rows.map((r) => [
    r.sku,
    r.name,
    list.get(r.sku)?.unit ?? '',
    r.quantity ?? '',
    '',
    r.id,
    r.accepted ? 'Yes' : 'No',
    r.file,
  ])
  // Show one balance per SKU, including receipts without an opening row.
  for (const sku of keys) {
    const product = list.get(sku)
    if (!product) continue
    const b = balance(p, sku, product.unit)
    const row = stock.find((r) => r[0] === sku)
    const totals = [b.onHand, b.reserved, b.free]
    if (row) row.push(...totals)
    else stock.push([sku, product.label, product.unit, '', '', '', '', 'Balance only', ...totals])
  }
  return {
    'Bill of Materials': [meta, materialHeads, ...rows],
    Stock: [
      meta,
      [...headers.Stock, 'Count ID', 'Confirmed', 'Source', 'On hand', 'Reserved', 'Available'],
      ...stock,
    ],
    Quotes: [
      meta,
      headers.Quotes,
      ...Object.entries(j.quotes).map(([sku, q]) => {
        const item = list.get(sku)
        return [
          sku,
          q.label ?? item?.label ?? sku,
          q.unit ?? item?.unit ?? '',
          q.unit === item?.unit ? '' : (amount(q.pack, item?.unit ?? 'm', true) ?? q.pack ?? ''),
          q.basis ?? item?.unit ?? '',
          q.currency ?? iso,
          q.supplier ?? '',
          q.date,
          amount(q.price, 'm') ?? q.price,
        ]
      }),
    ],
    'Purchase List': [
      meta,
      materialHeads,
      ...rows.filter((_, i) => lines[i].buy > 0 || lines[i].missing),
    ],
    'Materials Check': [
      meta,
      ['Status', 'Record', 'Record ID', 'Issue'],
      ...checks.map((c) => [c.blocking ? 'Required' : 'Review', c.kind, c.id, c.message]),
    ],
    Closeout: [
      meta,
      [...closeHeads, 'Approval ID', 'Approved revision', 'Movement IDs'],
      ...closeRows(p).map((r) => [
        ...r,
        a?.id ?? '',
        a?.revision ?? '',
        movements(p)
          .filter((m) => m.project === p.id && m.layout === l.id && m.sku === r[0])
          .map((m) => m.id)
          .join(', '),
      ]),
    ],
  }
}

export function parseCSV(raw: string) {
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(raw)) throw Error('Invalid CSV text')
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const rows: string[][] = []
  let row: string[] = [],
    value = '',
    quoted = false,
    closed = false
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? '\n'
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          value += '"'
          i++
        } else {
          closed = true
          quoted = false
        }
      } else value += c
    } else if (c === ',' || c === '\n') {
      if (row.length >= limits.columns || value.length > limits.cell)
        throw Error('CSV column or cell limit exceeded')
      row.push(value)
      value = ''
      closed = false
      if (c === '\n') {
        if (row.some((x) => x.trim())) rows.push(row)
        row = []
        if (rows.length > limits.rows + 1) throw Error('Too many rows')
      }
    } else if (closed) throw Error('Unexpected text after quote')
    else if (c === '"' && !value) quoted = true
    else if (c === '"') throw Error('Unexpected quote')
    else value += c
  }
  if (quoted) throw Error('Unclosed quote')
  return rows
}
type Review = {
  index: number
  sku: string
  label: string
  before: string
  after: string
  reason: string
  confirm: boolean
  error: string
  old?: string
  quote?: Quote
  count?: number
}
const describe = (q: Quote, unit: string) =>
  [
    q.price,
    q.currency,
    'per',
    q.basis ?? unit,
    '·',
    q.unit ?? unit,
    q.pack,
    '·',
    q.date,
    q.supplier,
    q.label,
  ]
    .filter(Boolean)
    .join(' ')
export function inspect(p: Work, kind: Kind, grid: string[][]) {
  const start = grid[0]?.[0] === 'Pipes v1' ? 1 : 0
  if (start) {
    const m = grid[0]
    if (
      m[3] !== p.id ||
      m[7] !== p.job.active ||
      m[9] !== String(active(p).rev) ||
      m[11] !== currency(p) ||
      (kind === 'Stock' && m[13] !== p.job.stock.id)
    )
      throw Error('This export belongs to another project, layout revision, currency or inventory.')
  }
  const names = grid[start]?.map((n) => n.trim().toLowerCase()) ?? []
  if (
    !headers[kind].every((k) => names.includes(k.toLowerCase())) ||
    names.some((n) => !n) ||
    new Set(names).size !== names.length ||
    names.length > limits.columns
  )
    throw Error('Check headers against the ' + kind + ' template')
  const body = grid.slice(start + 1)
  if (!body.length || body.length > limits.rows) throw Error('Provide 1 to 2,000 data rows')
  const list = products(p),
    rows = p.job.stock.rows
  const seen = new Map<string, Review>()
  return body.map((row, i) => {
    const read = (name: string) => row[names.indexOf(name)]?.trim() ?? ''
    const sku = read('sku'),
      label = read('source label'),
      unit = read('unit'),
      pack = read('pack size'),
      item = list.get(sku)
    const r: Review = {
      index: start + i + 2,
      sku,
      label,
      before: '',
      after: '',
      reason: 'New',
      confirm: false,
      error: '',
    }
    if (
      row.length > names.length ||
      row.some((x) => x.length > limits.cell || x.includes('\u0000'))
    )
      r.error = 'Malformed row or long cell'
    else if (!item) r.error = 'Unknown SKU'
    else if (!label) r.error = 'Missing source label'
    else {
      const base = item.unit,
        grouped = unit === packFor(base)
      if (unit !== base && !grouped) r.error = 'Incompatible unit'
      else if (
        (grouped && !amount(pack, base, true)) ||
        (!grouped && pack && amount(pack, base, true) !== 1)
      )
        r.error = 'Invalid pack size'
      else if (kind === 'Stock') {
        const count = amount(read('quantity'), grouped ? 'pcs' : base)
        const size = grouped ? Number(pack) : 1
        const id = read('count id')
        const old = rows.find((v) => v.id === id)
        const matches = rows.filter(
          (v) => v.sku === sku || v.name.trim().toLowerCase() === label.toLowerCase(),
        )
        r.count = count === undefined ? undefined : amount(Number((count * size).toFixed(6)), base)
        r.before = matches
          .map((m) => m.name + ' · ' + m.quantity + ' ' + (m.accepted ? 'confirmed' : 'pending'))
          .join(', ')
        r.after =
          read('quantity') +
          ' ' +
          unit +
          (grouped ? ' × ' + pack : '') +
          ' → ' +
          (r.count ?? '?') +
          ' ' +
          base
        if (r.count === undefined) r.error = 'Invalid quantity'
        else if (id && (!old || old.sku !== sku)) r.error = 'Unknown or mismatched count ID'
        else if (read('confirmed') && read('confirmed') !== 'Yes')
          r.error = 'Unconfirmed source count'
        else if (old && old.name === label && old.quantity === r.count && old.accepted)
          r.error = 'Duplicate · unchanged'
        else if (ledger(p).some((m) => m.sku === sku)) r.error = 'Posted SKU · record a correction'
        else if (old?.page) r.error = 'Source record · review manually'
        else if (matches.length) {
          r.confirm = true
          r.old = old?.id
          r.reason = old ? 'Changed · replace count' : 'Possible duplicate · add distinct count'
        }
      } else {
        const prev = p.job.quotes[sku]
        const q: Quote = {
          price: read('price'),
          basis: read('quote basis'),
          unit,
          label,
          currency: read('currency'),
          supplier: read('supplier'),
          date: read('quote date'),
          ...(grouped ? { pack } : {}),
          ...(prev?.allowance !== undefined ? { allowance: prev.allowance } : {}),
        }
        const errors = terms(q, base, currency(p)).errors
        if (!validDate(q.date)) errors.push('Invalid date')
        if (amount(q.price, 'm') === undefined) errors.push('Invalid price')
        r.quote = q
        r.after = describe(q, base)
        if (prev) {
          r.before = describe(
            { ...prev, label: prev.label ?? item.label, currency: prev.currency ?? currency(p) },
            base,
          )
          r.confirm = true
          r.reason = 'Changed · replace quote'
          if (r.before === r.after) errors.push('Duplicate · unchanged')
        }
        r.error = errors.join(' · ')
      }
    }
    if (!r.error) {
      for (const key of [sku, ...(kind === 'Stock' ? ['label:' + label.toLowerCase()] : [])]) {
        const first = seen.get(key)
        if (first)
          for (const entry of [first, r]) {
            entry.confirm = true
            if (!entry.reason.includes('Duplicate'))
              entry.reason = 'Duplicate in file · ' + entry.reason
          }
        else seen.set(key, r)
      }
    }
    return r
  })
}
export function applyRows(
  p: Work,
  kind: Kind,
  grid: string[][],
  preview: Review[],
  selected: number[],
  confirmed: boolean,
  file: string,
) {
  const fresh = inspect(p, kind, grid)
  if (JSON.stringify(fresh) !== JSON.stringify(preview))
    throw Error('Data changed. Preview the file again.')
  if (!selected.length || new Set(selected).size !== selected.length)
    throw Error('Select unique rows')
  const quotes = { ...p.job.quotes },
    rows = p.job.stock.rows.map((r) => ({ ...r }))
  const used = new Set<string>()
  for (const i of selected) {
    const r = fresh[i]
    if (!r || r.error || (r.confirm && !confirmed))
      throw Error('Resolve errors and confirm changes before importing.')
    if (kind === 'Quotes') {
      if (!r.quote || used.has(r.sku)) throw Error('Choose one quote per SKU.')
      quotes[r.sku] = r.quote
      used.add(r.sku)
    } else {
      if (r.count === undefined || (r.old && used.has(r.old)))
        throw Error('Choose one change per count.')
      const old = rows.find((x) => x.id === r.old)
      if (old) used.add(old.id)
      const other = rows.filter((x) => x !== old && x.sku === r.sku && x.accepted)
      for (const match of other) match.combined = true
      const entry: Stock = {
        id: old?.id ?? uid(),
        page: 0,
        name: r.label,
        quantity: r.count,
        sku: r.sku,
        file,
        accepted: true,
        combined: !!other.length,
      }
      if (old) Object.assign(old, entry)
      else rows.push(entry)
    }
  }
  return { ...p, job: { ...p.job, quotes, stock: { ...p.job.stock, rows } } }
}
