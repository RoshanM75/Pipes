import { catalog, modules } from './catalog.ts'
import { components, estimate, isPipe, numeric, resolve } from './system.ts'
import type { Part } from './pipelineData.ts'
import {
  active,
  area,
  line,
  type Work,
  type Book,
  type Stock,
  type Layout,
  type Snapshot,
} from './workspace.ts'

export const currencies = [
  'SGD',
  'MYR',
  'USD',
  'EUR',
  'GBP',
  'INR',
  'AUD',
  'CAD',
  'NZD',
  'PHP',
  'THB',
  'IDR',
]
export const currency = (p: Work) => p.job.currency ?? 'SGD'
export type Unit = 'm' | 'pcs'
export type PurchaseUnit = Unit | 'roll' | 'pack'
export type Quote = {
  price: string
  date: string
  allowance?: string
  unit?: string
  pack?: string
  basis?: string
  currency?: string
  supplier?: string
  label?: string
}
export type Check = {
  kind: 'map' | 'assembly' | 'stock' | 'quote' | 'plan'
  id: string
  message: string
  blocking: boolean
}
export type Movement = {
  id: string
  time: string
  project: string
  layout: string
  sku: string
  unit: Unit
  type: 'Reserve' | 'Release' | 'Issue' | 'Return' | 'Receipt' | 'Correction'
  quantity: number
  ref: string
  cost?: number
  currency: string
  note: string
}
export type Approval = {
  id: string
  date: string
  project: string
  layout: string
  revision: number
  currency: string
  lines: Material[]
  subtotal: number
  inputs: string
}
export type Closing = {
  id: string
  date: string
  approval: string
  status: 'Partial' | 'Complete' | 'Reopened'
  ids: string[]
  note: string
}
export type Purchasing = {
  currency?: string
  moves?: Movement[]
  shared?: boolean
  retained?: Snapshot
  privateHistory?: Movement[]
  copiedOwners?: Record<string, string[]>
  approvals?: Approval[]
  closings?: Closing[]
}
export function validDate(v: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(v) &&
    !isNaN(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  )
}
export const rounded = (n: number) => Number(n.toFixed(6))
export const money = (n: number) => Math.round((n + Number.EPSILON * Math.max(1, n)) * 100) / 100
export function amount(v: unknown, unit: Unit, positive = false) {
  if (typeof v !== 'number' && typeof v !== 'string') return
  const s = String(v).trim()
  if (!/^\d+(?:\.\d{1,6})?$/.test(s)) return
  const n = Number(s)
  if (
    !Number.isFinite(n) ||
    n > 1e9 ||
    n < (positive ? 0.000001 : 0) ||
    (unit === 'pcs' && !Number.isInteger(n))
  )
    return
  return n
}
const slug = (v: string) =>
  v
    .trim()
    .replaceAll('½', '1/2')
    .replaceAll('¾', '3/4')
    .replaceAll('¼', '1/4')
    .replaceAll('″', 'in')
    .toUpperCase()
    .replace(/(\d)\s+(MM|IN)/g, '$1$2')
    .replace(/[^A-Z0-9.]+/g, '-')
    .replace(/^-|-$/g, '')
const family = (part: Part) =>
  isPipe(part) ? (part.mesh === 'pipe' ? 'HDPE' : 'LDPE') : part.mesh.toUpperCase()
export function skuOf(part: Part) {
  const suffix = slug(part.size)
  const kind = family(part)
  const label = isPipe(part) ? '' : slug(part.name)
  return [kind, label === kind ? '' : label, suffix].filter(Boolean).join('-')
}
export type Product = { sku: string; label: string; unit: Unit; aliases: string[] }
const standard: Part[] = []
for (let i = 0; i < modules.length; i++)
  for (const b of [false, true])
    for (const n of [false, true]) standard.push(...components(catalog(i, b, n)))
export function products(p: Work) {
  const list = new Map<string, Product>()
  const register = (sku: string, label: string, unit: Unit, alias: string) => {
    const prev = list.get(sku)
    if (prev) {
      if (!prev.aliases.includes(alias)) prev.aliases.push(alias)
    } else list.set(sku, { sku, label, unit, aliases: [alias] })
  }
  const parts = [
    ...standard,
    ...[p, ...p.job.layouts.flatMap((l) => (l.system ? [l.system] : []))].flatMap((s) =>
      s.items.flatMap((i) => components(resolve(i))),
    ),
  ]
  for (const part of parts) {
    const legacy = part.name + ' · ' + part.size
    register(
      skuOf(part),
      isPipe(part) ? family(part) + ' pipe · ' + part.size : legacy,
      isPipe(part) ? 'm' : 'pcs',
      legacy,
    )
  }
  for (const name of [
    'Quick-action valve',
    'HDPE equal tee',
    'HDPE equal elbow',
    'End cap',
    'Microdripper',
  ])
    register(slug(name), name, 'pcs', name)
  for (const v of p.job.stock.catalog ?? []) {
    if (
      !v ||
      !v.sku ||
      typeof v.sku !== 'string' ||
      typeof v.label !== 'string' ||
      !['pcs', 'm'].includes(v.unit) ||
      (list.has(v.sku) && list.get(v.sku)?.unit !== v.unit)
    )
      throw Error('Invalid inventory catalog')
    register(v.sku, v.label, v.unit, v.label)
  }
  return list
}
export function mapped(list: Map<string, Product>, value: string) {
  if (list.has(value)) return list.get(value)
  const options = [...list.values()].filter((k) => k.aliases.includes(value))
  if (options.length === 1) return options[0]
}
export function migrate(p: Work) {
  const list = products(p)
  for (const row of p.job.stock.rows) {
    const entry = mapped(list, row.sku)
    if (entry) row.sku = entry.sku
  }
  const quotes = p.job.quotes
  for (const old of Object.keys(quotes)) {
    const entry = mapped(list, old)
    if (entry && old !== entry.sku && !Object.hasOwn(quotes, entry.sku)) {
      quotes[entry.sku] = { ...quotes[old], label: quotes[old].label ?? old }
      delete quotes[old]
    }
  }
}
export const packFor = (u: Unit) => (u === 'm' ? 'roll' : 'pack')
export function terms(q: Quote, unit: Unit, iso: string) {
  const order = q.unit ?? unit,
    basis = q.basis ?? unit
  const grouped = packFor(unit)
  const size = order === unit && basis === unit ? 1 : amount(q.pack, unit, true)
  const allowance = amount(q.allowance ?? '0', unit)
  const price = amount(q.price, 'm')
  const errors: string[] = []
  if (
    ![unit, grouped].includes(order) ||
    ![unit, grouped].includes(basis) ||
    (basis === grouped && order !== grouped)
  )
    errors.push('Incompatible purchase unit or price basis')
  if (!size) errors.push('Enter a positive ' + grouped + ' size in ' + unit)
  if (allowance === undefined) errors.push('Enter an allowance in ' + unit + ' or zero')
  if ((q.currency ?? iso) !== iso || !currencies.includes(iso))
    errors.push('Quote currency must match ' + iso)
  if (q.price.trim() && price === undefined) errors.push('Enter a nonnegative unit price')
  if (q.date && !validDate(q.date)) errors.push('Check the quote date')
  return { order, basis, size, allowance, price, errors }
}
export function calculate(required: number, usable: number, unit: Unit, q: Quote, iso: string) {
  const { order, basis, size, allowance, price, errors } = terms(q, unit, iso)
  if (amount(required, unit) === undefined || amount(usable, unit) === undefined)
    errors.push('Invalid quantity')
  const buy = rounded(Math.max(0, required + (allowance ?? 0) - usable))
  const count =
    size && allowance !== undefined
      ? order === unit
        ? buy
        : Math.ceil(Math.round(buy * 1e6) / Math.round(size * 1e6))
      : undefined
  const delivered =
    count === undefined || !size ? undefined : rounded(count * (order === unit ? 1 : size))
  const surplus = delivered === undefined ? undefined : rounded(delivered - buy)
  if (buy && price === undefined) errors.push('Missing price')
  if (buy && !q.date) errors.push('Missing quote date')
  const value =
    !size || delivered === undefined || price === undefined
      ? undefined
      : price * (basis === unit ? delivered : count!)
  if (
    value !== undefined &&
    (!Number.isSafeInteger(Math.round(value * 100)) || !Number.isFinite(value))
  )
    errors.push('Check the extended price')
  const cost = errors.some((e) => e !== 'Missing quote date')
    ? undefined
    : !buy
      ? 0
      : value === undefined
        ? undefined
        : money(value)
  return { buy, order, basis, size, allowance, price, count, delivered, surplus, cost, errors }
}
export const ledger = (p: Work) => p.job.moves ?? []
export const movements = (p: Work) => [...(p.job.privateHistory ?? []), ...ledger(p)]
export function remaining(m: Movement, moves: Movement[]) {
  return rounded(
    m.quantity - moves.filter((x) => x.ref === m.id).reduce((n, x) => n + x.quantity, 0),
  )
}
export function opening(rows: Stock[], sku: string, unit: Unit) {
  let seen = false,
    sum = 0
  for (const r of rows)
    if (r.sku === sku && r.accepted && r.name.trim() && amount(r.quantity, unit) !== undefined) {
      if (!seen || r.combined) sum += r.quantity ?? 0
      seen = true
    }
  return rounded(sum)
}
export function balances(
  rows: Stock[],
  moves: Movement[],
  sku: string,
  unit: Unit,
  project: string,
  layout: string,
) {
  let onHand = opening(rows, sku, unit),
    reserved = 0,
    own = 0
  const amounts = new Map<string, number>()
  for (const m of moves) {
    if (m.sku !== sku) continue
    const n = m.quantity
    if (
      m.unit !== unit ||
      amount(Math.abs(n), unit, true) === undefined ||
      (n < 0 && m.type !== 'Correction')
    )
      throw Error('Invalid movement quantity or unit')
    if (m.ref) {
      const left = amounts.get(m.ref)
      if (left === undefined || n > left)
        throw Error('Exceeds the remaining ' + (m.type === 'Return' ? 'issue' : 'reservation'))
      amounts.set(m.ref, rounded(left - n))
    }
    if (m.type === 'Reserve' || m.type === 'Issue') amounts.set(m.id, n)
    const change =
      m.type === 'Reserve' ? n : m.type === 'Release' || (m.type === 'Issue' && m.ref) ? -n : 0
    reserved = rounded(reserved + change)
    if (m.project === project && m.layout === layout) own = rounded(own + change)
    onHand = rounded(
      onHand +
        (m.type === 'Issue' ? -n : ['Receipt', 'Return', 'Correction'].includes(m.type) ? n : 0),
    )
    if (reserved < 0 || onHand < reserved || onHand > 1e9)
      throw Error('Insufficient available stock or outstanding reservation')
  }
  return {
    onHand,
    reserved,
    own,
    free: rounded(onHand - reserved),
    available: rounded(onHand - reserved + own),
  }
}
export function balance(p: Work, sku: string, unit: Unit) {
  return balances(p.job.stock.rows, ledger(p), sku, unit, p.id, p.job.active)
}
function checkMovement(m: Movement, prior: Map<string, Movement>) {
  if (
    !m ||
    !['Reserve', 'Issue', 'Release', 'Return', 'Receipt', 'Correction'].includes(m.type) ||
    ![m.id, m.project, m.sku, m.time, m.layout].every((v) => typeof v === 'string' && v.trim()) ||
    typeof m.ref !== 'string' ||
    typeof m.note !== 'string' ||
    typeof m.quantity !== 'number' ||
    !['m', 'pcs'].includes(m.unit) ||
    !currencies.includes(m.currency) ||
    !Number.isFinite(Date.parse(m.time)) ||
    prior.has(m.id)
  )
    throw Error('Invalid or duplicate movement')
  if (
    m.type === 'Receipt'
      ? amount(m.cost, 'm') === undefined || typeof m.cost !== 'number' || money(m.cost) !== m.cost
      : m.cost !== undefined
  )
    throw Error('Enter a receipt total with at most two decimal places')
  if (m.type === 'Correction' && !m.note.trim()) throw Error('Give a reason for the correction')
  if (m.ref || ['Return', 'Release'].includes(m.type)) {
    const ref = prior.get(m.ref)
    if (
      !ref ||
      !['Issue', 'Return', 'Release'].includes(m.type) ||
      ref.type !== (m.type === 'Return' ? 'Issue' : 'Reserve') ||
      ref.sku !== m.sku ||
      ref.layout !== m.layout ||
      ref.project !== m.project
    )
      throw Error('Select the matching reservation or issue')
  }
}
export function post(p: Work, m: Movement): Work {
  const moves = ledger(p),
    previous = new Map(moves.map((x) => [x.id, x]))
  const before = previous.get(m.id)
  if (before) {
    if (JSON.stringify(before) !== JSON.stringify(m)) throw Error('Movement ID already used')
    return p
  }
  if (
    m.project !== p.id ||
    m.layout !== p.job.active ||
    m.currency !== currency(p) ||
    products(p).get(m.sku)?.unit !== m.unit
  )
    throw Error('Check the project, layout, currency and SKU')
  checkMovement(m, previous)
  if (p.job.privateHistory?.some((x) => x.id === m.id)) throw Error('Movement ID already used')
  const entry = products(p).get(m.sku)!
  const stock = p.job.stock
  const catalog = stock.catalog ?? []
  const next = {
    ...p,
    job: {
      ...p.job,
      stock: catalog.some((v) => v.sku === m.sku)
        ? stock
        : { ...stock, catalog: [...catalog, { sku: m.sku, unit: m.unit, label: entry.label }] },
      moves: [...moves, m],
    },
  }
  balance(next, m.sku, m.unit)
  return next
}
export function join(p: Work, b: Book): Work {
  if (p.job.shared) return p
  const existing = b.projects.find((x) => x.job.shared)
  if (existing && ledger(p).some((m) => m.type === 'Reserve' && remaining(m, ledger(p)) > 0))
    throw Error('Issue or release outstanding private reservations before switching inventories.')
  if (!existing && ledger(p).some((m) => m.project !== p.id))
    throw Error('Choose a project with its own opening counts to start a shared inventory.')
  if (existing && ledger(p).some((m) => ledger(existing).some((x) => x.id === m.id)))
    throw Error(
      'This copy already contains shared movements. Keep the copy separate to avoid counting them twice.',
    )
  const stock = existing?.job.stock ?? {
    ...p.job.stock,
    id: crypto.randomUUID(),
    rows: structuredClone(p.job.stock.rows),
  }
  return {
    ...p,
    job: {
      ...p.job,
      shared: true,
      stock,
      retained: p.job.stock,
      privateHistory: existing ? movements(p) : p.job.privateHistory,
      files: existing
        ? p.job.files
        : p.job.files.map((f) =>
            f.photo?.kind === 'stock' && f.photo.container === p.job.stock.id
              ? { ...f, photo: { ...f.photo, container: stock.id } }
              : f,
          ),
      moves: existing ? ledger(existing) : ledger(p),
    },
  }
}
export function replaceWork(b: Book, p: Work): Book {
  const old = b.projects.find((x) => x.id === p.id)
  if (!old || p.id !== b.active) throw Error('Project changed. Reopen it.')
  const j = p.job
  return {
    ...b,
    projects: b.projects.map((x) =>
      x === old
        ? p
        : j.shared && x.job.shared
          ? { ...x, job: { ...x.job, stock: j.stock, moves: j.moves } }
          : x,
    ),
  }
}
export type Source = { item: string; part: string; title: string; map: string[]; quantity?: number }
export type Material = ReturnType<typeof calculate> &
  ReturnType<typeof balance> & {
    key: string
    label: string
    needed: number
    missing: number
    unit: Unit
    date: string
    supplier: string
    sources: Source[]
  }
export function bill(p: Work) {
  const l = active(p),
    list = products(p),
    iso = currency(p)
  const checks: Check[] = []
  const problem = (kind: Check['kind'], id: string, message: string, blocking = true) =>
    checks.push({ kind, id, message, blocking })
  const groups = new Map<string, { sources: Source[]; prices: Set<number>; product: Product }>()
  const activeParts = new Map<string, Part>()
  for (const i of p.items)
    for (const part of resolve(i).parts) activeParts.set(JSON.stringify([i.id, part.id]), part)
  for (const f of l.features) {
    if (!f.instance) {
      if (line(f)) problem('map', f.id, f.name + ' · missing accepted length')
      else if (!area(f) && !['Junction', 'Waypoint'].includes(f.kind))
        problem('map', f.id, f.name + ' · map only, no linked part', false)
    } else {
      const part = activeParts.get(JSON.stringify([f.instance, f.part]))
      if (
        !part ||
        (line(f) && part.mesh !== (f.kind === 'LDPE lateral' ? 'ldpe' : 'pipe')) ||
        (!line(f) && isPipe(part))
      )
        problem('map', f.id, f.name + ' · relink the installed part')
    }
  }
  for (const { item, part, quantity } of estimate(p.items).lines) {
    const i = p.items.find((v) => v.id === item)!,
      sku = skuOf(part),
      product = list.get(sku)!
    const g = groups.get(sku) ?? { sources: [], prices: new Set<number>(), product }
    const price = numeric(i.inputs[part.id]?.price, 'nonnegative')
    if (price !== undefined) g.prices.add(price)
    const map = l.features.filter((f) => f.instance === item && f.part === part.id).map((f) => f.id)
    const good = quantity !== undefined && amount(quantity, product.unit, true) !== undefined
    if (!good)
      problem(
        map.length ? 'map' : 'assembly',
        map[0] ?? item,
        resolve(i).title + ' · ' + part.name + ' needs an accepted length',
      )
    if (!part.size.trim() || !slug(part.size))
      problem('assembly', item, part.name + ' · ambiguous SKU or size')
    g.sources.push({
      item,
      part: part.id,
      title: resolve(i).title,
      map,
      quantity: good ? quantity : undefined,
    })
    groups.set(sku, g)
  }
  const seen = new Set<string>()
  for (const row of p.job.stock.rows) {
    const item = list.get(row.sku)
    const other = p.job.stock.rows.some(
      (r) =>
        r !== row &&
        ((row.sku && r.sku === row.sku) ||
          (r.name.trim() && r.name.trim().toLowerCase() === row.name.trim().toLowerCase()) ||
          (/female.*elbow/i.test(row.name) && /female.*elbow/i.test(r.name))),
    )
    if (
      !row.accepted ||
      !item ||
      !row.name.trim() ||
      amount(row.quantity, item.unit) === undefined
    ) {
      problem(
        'stock',
        row.id,
        (row.name || 'Field count') +
          ' · ' +
          (!item
            ? 'unmatched SKU'
            : amount(row.quantity, item.unit) === undefined
              ? 'invalid quantity'
              : 'confirm count') +
          (other ? ' · possible duplicate' : ''),
        row.accepted,
      )
    } else if (seen.has(row.sku) && !row.combined)
      problem('stock', row.id, row.name + ' · confirm duplicate counts')
    if (row.accepted) seen.add(row.sku)
  }
  for (const key of Object.keys(p.job.quotes)) {
    if (!list.has(key)) problem('quote', key, key + ' · unmatched legacy quote, confirm its SKU')
  }
  if (p.job.stock.date && !validDate(p.job.stock.date)) problem('stock', '', 'Check the count date')
  if (!groups.size) problem('plan', '', 'Install an assembly or accept a mapped length')
  const lines: Material[] = Array.from(groups, ([key, { product, sources, prices }]) => {
    const missing = sources.filter((s) => s.quantity === undefined).length
    const needed = rounded(sources.reduce((n, x) => n + (x.quantity ?? 0), 0))
    const b = balance(p, key, product.unit)
    const q = p.job.quotes[key] ?? {
      price: prices.size === 1 ? String([...prices][0]) : '',
      date: '',
    }
    const calc = calculate(needed, b.available, product.unit, q, iso)
    if (prices.size > 1 && !q.price && calc.buy)
      problem('quote', key, product.label + ' · multiple price hints. Enter a quote.')
    for (const e of calc.errors) problem('quote', key, product.label + ' · ' + e)
    return {
      ...b,
      ...calc,
      key,
      label: product.label,
      needed,
      missing,
      unit: product.unit,
      date: q.date,
      supplier: q.supplier ?? '',
      sources,
      cost: missing ? undefined : calc.cost,
    }
  })
  const cents = lines.reduce((n, v) => n + Math.round((v.cost ?? 0) * 100), 0)
  if (!Number.isSafeInteger(cents)) problem('plan', '', 'Check the total of the quoted amounts')
  const subtotal = cents / 100
  return { lines, checks, subtotal, ready: !checks.some((x) => x.blocking), iso }
}
export const materials = (p: Work) => bill(p).lines
export function approve(p: Work): Work {
  const { lines, ready, subtotal, iso } = bill(p)
  if (!ready) throw Error('Resolve required checks before approval.')
  const { stock, quotes } = p.job,
    l = active(p)
  const approval: Approval = {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    project: p.id,
    layout: l.id,
    revision: l.rev,
    currency: iso,
    lines,
    subtotal,
    inputs: JSON.stringify({
      layout: l.id,
      revision: l.rev,
      items: p.items,
      catalog: [...products(p).values()].map(({ sku, label, unit }) => ({ sku, label, unit })),
      features: l.features,
      stock,
      quotes,
      moves: ledger(p),
    }),
  }
  return { ...p, job: { ...p.job, approvals: [...(p.job.approvals ?? []), approval] } }
}
export function reconcile(p: Work, a?: Approval, moves = movements(p)) {
  const items = moves.filter((m) => m.project === p.id && m.layout === (a?.layout ?? p.job.active))
  const keys = new Set([...(a?.lines ?? []).map((l) => l.key), ...items.map((m) => m.sku)])
  return [...keys].map((sku) => {
    const row = a?.lines.find((l) => l.key === sku)
    const entries = items.filter((m) => m.sku === sku)
    const sum = (type: Movement['type']) =>
      rounded(entries.filter((x) => x.type === type).reduce((n, m) => n + m.quantity, 0))
    const issued = sum('Issue'),
      returned = sum('Return'),
      used = rounded(issued - returned),
      purchased = sum('Receipt'),
      cost = money(entries.reduce((n, m) => n + (m.cost ?? 0), 0))
    const target = row ? rounded(row.needed + (row.allowance ?? 0)) : 0
    return {
      sku,
      unit: row?.unit ?? entries[0].unit,
      target,
      ordered: row?.delivered ?? 0,
      plannedCost: row?.cost ?? 0,
      purchased,
      cost,
      issued,
      returned,
      used,
      variance: rounded(used - target),
      costVariance: money(cost - (row?.cost ?? 0)),
    }
  })
}
export function closePeriod(p: Work, id: string, status: Closing['status'], note: string): Work {
  const a = p.job.approvals?.find((x) => x.id === id && x.layout === p.job.active)
  if (!a) throw Error('Choose an approved estimate for this layout.')
  const ids = movements(p)
    .filter((x) => x.project === p.id && x.layout === a.layout)
    .map((x) => x.id)
  const previous = p.job.closings?.filter((c) => c.approval === id).at(-1)
  if (
    previous &&
    previous.status === status &&
    previous.note === note &&
    JSON.stringify(previous.ids) === JSON.stringify(ids)
  )
    return p
  const close = {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    approval: id,
    ids,
    status,
    note,
  }
  return { ...p, job: { ...p.job, closings: [...(p.job.closings ?? []), close] } }
}
export function validatePurchasing(p: Work) {
  const j = p.job
  if (
    !currencies.includes(currency(p)) ||
    (j.shared !== undefined && typeof j.shared !== 'boolean')
  )
    throw Error('Invalid project settings')
  const list = products(p)
  const prior = new Map<string, Movement>()
  if (j.privateHistory?.length && !j.retained) throw Error('Missing prior inventory')
  for (const [stock, entries] of [
    [j.retained, j.privateHistory ?? []],
    [j.stock, ledger(p)],
  ] as const) {
    if (!stock) continue
    const keys = new Map<string, Unit>(),
      local = new Map<string, Movement>()
    if (!Array.isArray(entries)) throw Error('Invalid stock history')
    for (const m of entries) {
      checkMovement(m, local)
      if (prior.has(m.id)) throw Error('Repeated movement ID')
      if (m.project !== p.id && !j.shared && !j.copiedOwners?.[m.project]?.includes(m.layout))
        throw Error('Unknown movement project')
      local.set(m.id, m)
      if (
        m.project === p.id &&
        (!j.layouts.some((l) => l.id === m.layout) || m.currency !== currency(p))
      )
        throw Error('Invalid movement scope')
      if ((stock.catalog?.find((v) => v.sku === m.sku)?.unit ?? list.get(m.sku)?.unit) !== m.unit)
        throw Error('Invalid base unit')
      prior.set(m.id, m)
      keys.set(m.sku, m.unit)
    }
    for (const [k, u] of keys) balances(stock.rows, entries, k, u, p.id, j.active)
  }
  for (const q of Object.values(j.quotes))
    if (Object.values(q).some((x) => typeof x !== 'string')) throw Error('Invalid quote')
  const unique = new Set<string>()
  for (const a of j.approvals ?? []) {
    if (
      a.currency !== currency(p) ||
      !a.id ||
      unique.has(a.id) ||
      !j.layouts.some((l) => l.id === a.layout) ||
      a.project !== p.id ||
      !validDate(a.date.slice(0, 10)) ||
      !currencies.includes(a.currency)
    )
      throw Error('Invalid approval')
    unique.add(a.id)
    const d = JSON.parse(a.inputs)
    if (
      d.layout !== a.layout ||
      d.revision !== a.revision ||
      !Number.isInteger(a.revision) ||
      a.revision < 1
    )
      throw Error('Invalid layout revision')
    const frozen: Layout = { ...active(p), id: d.layout, features: d.features, rev: d.revision }
    const snapshot: Work = {
      ...p,
      items: d.items,
      job: {
        ...j,
        active: d.layout,
        layouts: [frozen],
        currency: a.currency,
        stock: { ...d.stock, catalog: d.catalog ?? d.stock.catalog },
        quotes: d.quotes,
        moves: d.moves,
      },
    }
    const result = bill(snapshot)
    if (
      !result.ready ||
      result.subtotal !== a.subtotal ||
      JSON.stringify(result.lines) !== JSON.stringify(a.lines)
    )
      throw Error('Approved inputs and totals disagree')
  }
  for (const c of j.closings ?? []) {
    const a = j.approvals?.find((v) => v.id === c.approval)
    if (
      !a ||
      !c.id ||
      unique.has(c.id) ||
      typeof c.note !== 'string' ||
      !['Partial', 'Complete', 'Reopened'].includes(c.status) ||
      !validDate(c.date.slice(0, 10)) ||
      !Array.isArray(c.ids) ||
      new Set(c.ids).size !== c.ids.length ||
      c.ids.some((id) => prior.get(id)?.project !== p.id || prior.get(id)?.layout !== a.layout)
    )
      throw Error('Invalid closeout')
    unique.add(c.id)
  }
}

// No editor may truncate or rewrite historical entries, even when committing asynchronously.
export function protectHistory(old: Book, next: Book) {
  for (const p of old.projects) {
    const after = next.projects.find((x) => x.id === p.id)
    if (!after) throw Error('Archive the project to retain its history.')
    for (const key of ['approvals', 'closings', 'moves'] as const) {
      const before = key === 'moves' ? movements(p) : (p.job[key] ?? []),
        updated = key === 'moves' ? movements(after) : (after.job[key] ?? [])
      if (JSON.stringify(before) !== JSON.stringify(updated.slice(0, before.length)))
        throw Error('This would replace posted history.')
    }
    if (
      !p.job.shared &&
      after.job.shared &&
      JSON.stringify(after.job.retained) === JSON.stringify(p.job.stock)
    )
      continue
    const locked = new Set(ledger(p).map((m) => m.sku))
    const counts = (v: Work) =>
      JSON.stringify(v.job.stock.rows.filter((r) => r.accepted && locked.has(r.sku)))
    if (counts(p) !== counts(after)) throw Error('Record a stock correction for a posted SKU.')
  }
}
