import { Photos } from './Photos'
import { closeHeads, closeRows } from './exchange'
import { Exchange } from './ExchangeUI'
import { useRef, useState } from 'react'
import { ArrowRight, ClipboardCheck, PackagePlus, CheckCircle2, AlertCircle } from 'lucide-react'
import { Grid, type Edit } from './Records'
import { active, line, result, suspect, uid, type Work, type Stock, type Book } from './workspace'
import {
  bill,
  amount,
  approve,
  currency,
  currencies,
  ledger,
  movements,
  remaining,
  post,
  products,
  packFor,
  balance,
  closePeriod,
  join,
  terms,
  type Movement,
  type Quote,
  type Check,
  type Product,
  type Material,
} from './purchasing'
import { stockImage, alternatives, ldpe } from './sources'
import { resolve } from './system'
import { measured } from './routing'
import './materials.css'

type Jump = (c: Check) => void
type Context = Edit & { jump?: Jump; book?: Book; report?: boolean }
const fmt = (value?: number) => (value === undefined ? '—' : value.toFixed(2))
function Header({ p }: { p: Work }) {
  const { lines, subtotal, iso, checks, ready } = bill(p),
    l = active(p)
  return (
    <section className="cost-banner">
      <div>
        <small>
          {l.name} · R{l.rev}
        </small>
        <h3>
          Priced subtotal · {iso} {fmt(subtotal)}
        </h3>
        <span>
          {lines.length} material{lines.length === 1 ? '' : 's'} ·{' '}
          {lines.filter((r) => r.buy > 0 && !r.missing).length} to order ·{' '}
          {lines.filter((r) => r.cost === undefined).length} unpriced
        </span>
      </div>
      <strong className={ready ? 'ok' : ''}>
        {ready ? <CheckCircle2 /> : <AlertCircle />}
        {ready
          ? 'Ready for approval'
          : 'Draft · ' + checks.filter((c) => c.blocking).length + ' required checks'}
      </strong>
    </section>
  )
}
function LineTable({
  p,
  report,
  lines = bill(p).lines,
  jump,
}: {
  p: Work
  report?: boolean
  lines?: Material[]
  jump?: Jump
}) {
  return (
    <Grid
      heads={[
        'Material',
        'Required',
        'Allowance',
        'Usable',
        'Net need',
        'Order',
        'Surplus',
        'Quote basis',
        'Subtotal',
      ]}
      rows={lines.map((r) => [
        <div className="line-details">
          <b>{r.label}</b>
          <small className="sku">{r.key}</small>
          {!report && (
            <details>
              <summary>
                {r.sources.length} contribution{r.sources.length === 1 ? '' : 's'}
              </summary>
              {r.sources.map((s) => (
                <div key={s.item + '/' + s.part}>
                  <button
                    className="text-link"
                    onClick={() =>
                      jump?.({ kind: 'assembly', id: s.item, message: '', blocking: false })
                    }
                  >
                    {s.title} · {s.part} · {s.quantity ?? '?'} {r.unit}
                  </button>
                  {s.map.map((k) => (
                    <button
                      className="text-link"
                      key={k}
                      onClick={() => jump?.({ kind: 'map', id: k, message: '', blocking: false })}
                    >
                      Map · {k}
                    </button>
                  ))}
                </div>
              ))}
            </details>
          )}
        </div>,
        (r.missing ? r.needed + ' + ?' : r.needed) + ' ' + r.unit,
        r.allowance ?? '?',
        r.available,
        r.missing ? '—' : r.buy,
        <b>
          {r.missing || r.count === undefined
            ? '—'
            : r.count +
              ' ' +
              r.order +
              (r.count !== 1 && ['pack', 'roll'].includes(r.order) ? 's' : '')}
          {r.order !== r.unit && r.size ? ' × ' + r.size + ' ' + r.unit : ''}
        </b>,
        r.missing ? '—' : (r.surplus ?? '—'),
        <div>
          {r.price === undefined ? 'No price' : r.price + ' / ' + r.basis}
          <small className="sku">
            {r.date} {r.supplier}
          </small>
        </div>,
        <b>{fmt(r.cost)}</b>,
      ])}
    />
  )
}
function QuoteEditor({ p, save, product }: { product: Product } & Edit) {
  const { sku, unit, label } = product,
    iso = currency(p),
    q = p.job.quotes[sku] ?? { price: '', date: '' }
  const patch = (values: Partial<Quote>) =>
    save({
      ...p,
      job: { ...p.job, quotes: { ...p.job.quotes, [sku]: { currency: iso, ...q, ...values } } },
    })
  const order = q.unit ?? unit,
    basis = q.basis ?? unit
  const choices = [unit, packFor(unit)]
  const check = terms(q, unit, iso)
  const numberField = (name: string, k: 'allowance' | 'pack' | 'price', defaultValue = '') => (
    <label>
      {name}
      <input
        aria-label={name + ' ' + sku}
        inputMode="decimal"
        value={q[k] ?? defaultValue}
        onChange={(e) => patch({ [k]: e.target.value })}
      />
    </label>
  )
  return (
    <section className="quote-card" id={'quote-' + sku}>
      <strong>{label}</strong>{' '}
      <small>
        {sku} · {q.currency ?? iso} {q.label}
      </small>
      <div className="quote-fields">
        {numberField('Allowance (' + unit + ')', 'allowance', '0')}
        <label>
          Purchase unit
          <select
            aria-label={'Purchase unit ' + sku}
            value={order}
            onChange={(e) =>
              patch({
                unit: e.target.value,
                basis: e.target.value,
                pack: e.target.value === unit ? '' : (q.pack ?? ''),
              })
            }
          >
            {choices.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {(order !== unit || basis !== unit) && numberField('Size (' + unit + ')', 'pack')}
        <label>
          Price per
          <select
            aria-label={'Price basis ' + sku}
            value={basis}
            onChange={(e) => patch({ basis: e.target.value })}
          >
            {choices.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {numberField('Quote price', 'price')}
        <label>
          Quote date
          <input
            aria-label={'Quote date ' + sku}
            type="date"
            value={q.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </label>
        <label>
          Supplier
          <input
            aria-label={'Supplier ' + sku}
            value={q.supplier ?? ''}
            onChange={(e) => patch({ supplier: e.target.value })}
          />
        </label>
      </div>
      {check.errors.length > 0 && <p className="cost-alert">{check.errors.join(' · ')}</p>}
      {q.currency && q.currency !== iso && (
        <button className="secondary" onClick={() => patch({ price: '', date: '', currency: iso })}>
          Clear and re-quote in {iso}
        </button>
      )}
    </section>
  )
}
function StockTable({ p, save, report, book }: Context) {
  const j = p.job,
    stock = j.stock,
    list = products(p)
  const [message, tell] = useState('')
  function update(row: Stock, patch: Partial<Stock>) {
    const next = { ...row, ...patch },
      sku = list.get(next.sku)
    if (next.accepted) {
      if (!sku || !next.name.trim() || amount(next.quantity, sku.unit) === undefined)
        return tell('Enter a label, known SKU and valid quantity.')
      const other = stock.rows.filter(
        (r) =>
          r !== row &&
          r.accepted &&
          (r.sku === next.sku ||
            r.name.toLowerCase() === next.name.toLowerCase() ||
            (suspect(r) && suspect(row))),
      )
      if (
        other.length &&
        !window.confirm(
          'Confirm these counts are distinct and may be combined with ' +
            other.map((v) => v.name + ' · ' + v.quantity).join(', ') +
            '?',
        )
      )
        return
      next.combined = !!other.length
    }
    const rows = stock.rows.map((r) =>
      r === row
        ? next
        : next.accepted && next.combined && r.accepted && r.sku === next.sku
          ? { ...r, combined: true }
          : r,
    )
    save({ ...p, job: { ...j, stock: { ...stock, rows } } })
    tell(next.accepted ? 'Accepted ' + next.name : 'Count pending confirmation')
  }
  const balances = [
    ...new Set([
      ...stock.rows.filter((v) => v.accepted).map((v) => v.sku),
      ...ledger(p).map((v) => v.sku),
    ]),
  ].flatMap((sku) => {
    const item = list.get(sku)
    if (!item) return []
    const b = balance(p, sku, item.unit)
    return [[sku, item.unit, b.onHand, b.reserved, b.free, b.own, b.available]]
  })
  const lock = (r: Stock) => ledger(p).some((m) => m.sku === r.sku)
  return (
    <>
      <h3 id="stock-">{j.shared ? 'Shared inventory' : 'Project stock'} · opening counts</h3>
      <p>
        {stock.date || 'Undated'} · {stock.id}. Only confirmed counts enter the balance. Once a
        movement is posted, use a correction for that SKU.
      </p>
      {!report && (
        <div className="job-row">
          <label>
            Count date
            <input
              type="date"
              value={stock.date}
              onChange={(e) =>
                save({ ...p, job: { ...j, stock: { ...stock, date: e.target.value } } })
              }
            />
          </label>
          <button
            className="secondary"
            onClick={() => {
              const id = uid()
              save({
                ...p,
                job: {
                  ...j,
                  stock: {
                    ...stock,
                    rows: [
                      ...stock.rows,
                      {
                        id,
                        name: '',
                        file: 'Field count',
                        page: 0,
                        accepted: false,
                        combined: false,
                        sku: '',
                        quantity: null,
                      },
                    ],
                  },
                },
              })
              requestAnimationFrame(() =>
                document.getElementById('stock-' + id)?.scrollIntoView({ block: 'center' }),
              )
            }}
          >
            Add field count
          </button>
          {book && !j.shared && (
            <button
              className="secondary"
              onClick={() => {
                const shared = book.projects.find((x) => x.job.shared)
                if (
                  !window.confirm(
                    shared
                      ? 'Use shared balances from ' +
                          shared.name +
                          '? Private counts and movements will be archived. Only shared balances will be available for new movements.'
                      : 'Start shared inventory with these opening counts? Projects that join can record movements.',
                  )
                )
                  return
                try {
                  save(join(p, book))
                } catch (e) {
                  tell((e as Error).message)
                }
              }}
            >
              Use shared inventory
            </button>
          )}
          {j.retained && (
            <details>
              <summary>Original project counts</summary>
              <Grid
                heads={['Label', 'Quantity', 'SKU']}
                rows={j.retained.rows.map((r) => [r.name, r.quantity, r.sku])}
              />
            </details>
          )}
          <span role="status">{message}</span>
        </div>
      )}
      {balances.length > 0 && (
        <Grid
          heads={[
            'SKU',
            'Unit',
            'On hand',
            'Reserved',
            'Available',
            'Reserved here',
            'Usable here',
          ]}
          rows={balances}
        />
      )}
      <Grid
        heads={['Source', 'Original label', 'Quantity', 'SKU match', 'Status']}
        rows={stock.rows.map((r) => {
          const product = list.get(r.sku),
            locked = lock(r),
            edit = !report && !r.page && !locked
          return [
            <div id={'stock-' + r.id}>
              {r.page ? (
                <a href={stockImage(r.page)} target="_blank" rel="noreferrer">
                  p. {r.page}
                </a>
              ) : (
                r.file
              )}
              {!report && (
                <Photos
                  key={p.id + stock.id + r.id}
                  p={p}
                  save={save}
                  link={{ kind: 'stock', container: stock.id, target: r.id }}
                />
              )}
              {edit && !r.accepted && (
                <button
                  className="text-link"
                  onClick={() => {
                    if (confirm('Remove this pending count? Photos will stay in Overview.'))
                      save({
                        ...p,
                        job: { ...j, stock: { ...stock, rows: stock.rows.filter((x) => x !== r) } },
                      })
                  }}
                >
                  Remove count
                </button>
              )}
            </div>,
            edit ? (
              <input
                aria-label="Stock label"
                value={r.name}
                onChange={(e) => update(r, { name: e.target.value, accepted: false })}
              />
            ) : (
              r.name
            ),
            edit ? (
              <input
                aria-label="Stock quantity"
                type="number"
                min="0"
                step={product?.unit === 'pcs' ? 1 : 'any'}
                value={r.quantity ?? ''}
                onChange={(e) =>
                  update(r, { quantity: amount(e.target.value, 'm') ?? null, accepted: false })
                }
              />
            ) : (
              (r.quantity ?? '—')
            ),
            report || (locked && r.accepted) ? (
              r.sku
            ) : (
              <select
                aria-label={'Mapping ' + r.name}
                value={r.sku}
                onChange={(e) =>
                  update(r, { sku: e.target.value, accepted: false, combined: false })
                }
              >
                <option value="">Unmatched</option>
                {r.sku && !product && <option>{r.sku}</option>}
                {[...list.values()].map((k) => (
                  <option key={k.sku} value={k.sku}>
                    {k.sku} · {k.label} ({k.unit})
                  </option>
                ))}
              </select>
            ),
            <label>
              {!report && (
                <input
                  type="checkbox"
                  disabled={
                    locked ||
                    (!r.accepted &&
                      (!product ||
                        !r.name.trim() ||
                        amount(r.quantity, product.unit) === undefined))
                  }
                  checked={r.accepted}
                  onChange={(e) => update(r, { accepted: e.target.checked })}
                />
              )}
              {r.accepted
                ? 'Confirmed · ' + (product?.unit ?? '?')
                : locked
                  ? 'Post a correction'
                  : suspect(r)
                    ? 'Possible duplicate'
                    : r.sku
                      ? 'Confirm match'
                      : 'Unmatched'}
            </label>,
          ]
        })}
      />
    </>
  )
}
function MovementForm({ p, save }: Edit) {
  const list = products(p),
    moves = ledger(p)
  const [sku, setSku] = useState(() => bill(p).lines[0]?.key ?? [...list.keys()][0]),
    [type, change] = useState<Movement['type']>('Receipt')
  const [quantity, qty] = useState(''),
    [cost, price] = useState(''),
    [note, reason] = useState(''),
    [ref, match] = useState(''),
    [message, tell] = useState('')
  const pending = useRef(false),
    token = useRef(uid())
  const product = list.get(sku) ?? [...list.values()][0],
    unit = product.unit
  const b = balance(p, sku, unit)
  const refs = moves.filter(
    (m) =>
      m.project === p.id &&
      m.layout === p.job.active &&
      m.sku === sku &&
      m.type === (type === 'Return' ? 'Issue' : 'Reserve') &&
      remaining(m, moves) > 0,
  )
  async function submit() {
    if (pending.current) return
    pending.current = true
    try {
      const n = amount(type === 'Correction' ? quantity.replace(/^-/, '') : quantity, unit, true)
      if (n === undefined)
        throw Error('Enter a positive ' + unit + ' quantity, or a signed correction.')
      const movement: Movement = {
        sku,
        unit,
        type,
        quantity: quantity.startsWith('-') ? -n : n,
        project: p.id,
        layout: p.job.active,
        ref,
        currency: currency(p),
        id: token.current,
        time: new Date().toISOString(),
        note,
        ...(type === 'Receipt' ? { cost: amount(cost, 'm') } : {}),
      }
      const apply = () => {
        if (save(post(p, movement)) === false) return
        token.current = uid()
        qty('')
        price('')
        match('')
        reason('')
        tell(type + ' posted · ' + movement.id)
      }
      if (navigator.locks) await navigator.locks.request('pipes.inventory', apply)
      else apply()
    } catch (e) {
      tell((e as Error).message)
    } finally {
      pending.current = false
    }
  }
  return (
    <section className="box move-form" id="movement">
      <div className="job-row">
        <PackagePlus size={19} />
        <b>Stock movement</b>
        <span>
          {p.job.shared ? 'Shared' : 'Private'} · {unit}
        </span>
      </div>
      <div className="job-row">
        <label>
          Stock SKU
          <select
            value={sku}
            onChange={(e) => {
              setSku(e.target.value)
              match('')
              qty('')
            }}
          >
            {[...list.values()].map((v) => (
              <option key={v.sku} value={v.sku}>
                {v.sku} · {v.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Movement
          <select
            aria-label="Movement"
            value={type}
            onChange={(e) => {
              change(e.target.value as Movement['type'])
              match('')
            }}
          >
            {['Receipt', 'Reserve', 'Issue', 'Release', 'Return', 'Correction'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {['Issue', 'Release', 'Return'].includes(type) && (
          <label>
            Against
            <select aria-label="Against" value={ref} onChange={(e) => match(e.target.value)}>
              <option value="">{type === 'Issue' ? 'Unreserved stock' : 'Select a record'}</option>
              {refs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.type} {r.id.slice(0, 8)} · {remaining(r, moves)} {unit} left
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Quantity ({unit})
          <input inputMode="decimal" value={quantity} onChange={(e) => qty(e.target.value)} />
        </label>
        {type === 'Receipt' && (
          <label>
            Receipt total ({currency(p)})
            <input inputMode="decimal" value={cost} onChange={(e) => price(e.target.value)} />
          </label>
        )}
        <label>
          {type === 'Correction' ? 'Correction reason' : 'Note'}
          <input value={note} onChange={(e) => reason(e.target.value)} />
        </label>
        <button className="primary" onClick={submit}>
          Post {type.toLowerCase()}
        </button>
      </div>
      <div className="movement-balance">
        On hand <b>{b.onHand}</b> Reserved <b>{b.reserved}</b> Available <b>{b.free}</b> For this
        layout <b>{b.own}</b>
      </div>
      <p role="status">{message}</p>
    </section>
  )
}
export function Closeout({ p, save, report }: Context) {
  const approvals = (p.job.approvals ?? []).filter((v) => v.layout === p.job.active)
  const [selected, select] = useState(''),
    [note, set] = useState('')
  const a = approvals.find((v) => v.id === selected) ?? approvals.at(-1)
  const moves = movements(p),
    records = p.job.closings?.filter((c) => c.approval === a?.id) ?? []
  return (
    <>
      <h3>Closeout · {currency(p)}</h3>
      {!a ? (
        <p>
          Approve an estimate in Materials Check to compare costs and record closeout. Actuals below
          use posted movements.
        </p>
      ) : (
        <>
          {!report && (
            <label>
              Approved estimate
              <select value={a.id} onChange={(e) => select(e.target.value)}>
                {approvals.map((v) => (
                  <option value={v.id} key={v.id}>
                    R{v.revision} · {v.date.slice(0, 16)} · {v.currency} {fmt(v.subtotal)} ·{' '}
                    {v.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <b>
            Approved · R{a.revision} · {a.currency} {fmt(a.subtotal)} ·{' '}
            {records.at(-1)?.status ?? 'In progress'}
          </b>
        </>
      )}
      <Grid heads={closeHeads} rows={closeRows(p, a)} />
      <p>
        Use variance compares net use to requirement plus allowance. Cost variance compares posted
        receipts to the approved subtotal.
      </p>
      {!report && a && (
        <div className="job-row">
          <input
            aria-label="Closeout note"
            placeholder="Closeout note"
            value={note}
            onChange={(e) => set(e.target.value)}
          />
          {(['Partial', 'Complete', 'Reopened'] as const).map((status, i) => (
            <button
              className="secondary"
              key={status}
              onClick={() => save(closePeriod(p, a.id, status, note))}
            >
              {['Save partial closeout', 'Complete closeout', 'Reopen closeout'][i]}
            </button>
          ))}
        </div>
      )}
      {records.map((c) => (
        <details key={c.id}>
          <summary>
            {c.date.slice(0, 16)} · {c.status} · {c.ids.length} movements
          </summary>
          <p>{c.note}</p>
          <Grid
            heads={closeHeads}
            rows={closeRows(
              p,
              a,
              moves.filter((m) => c.ids.includes(m.id)),
            )}
          />
        </details>
      ))}
      {!report && (
        <>
          <MovementForm p={p} save={save} />
          <h3>Movement history</h3>
          {!!p.job.privateHistory?.length && (
            <p>
              Includes {p.job.privateHistory.length} archived private movements. Only current
              inventory entries can be issued or returned.
            </p>
          )}
          <Grid
            heads={[
              'Date',
              'Action',
              'SKU',
              'Quantity',
              'Receipt',
              'Project',
              'Movement ID',
              'Against',
              'Note',
            ]}
            rows={[...moves]
              .reverse()
              .map((m) => [
                m.time,
                m.type + (p.job.privateHistory?.includes(m) ? ' · private archive' : ''),
                m.sku,
                m.quantity + ' ' + m.unit,
                m.cost === undefined ? '' : m.currency + ' ' + fmt(m.cost),
                m.project,
                m.id,
                m.ref,
                m.note,
              ])}
          />
        </>
      )}
    </>
  )
}
export function MaterialsCheck({ p, save, jump }: Context) {
  const { checks, ready } = bill(p)
  const [message, tell] = useState('')
  const act = (approved: boolean) => {
    try {
      const next = approved
        ? approve(p)
        : { ...p, job: { ...p.job, history: [result(p, -1), ...p.job.history] } }
      if (save(next) !== false)
        tell(approved ? 'Approved estimate saved' : 'Draft saved in Calculations')
    } catch (e) {
      tell((e as Error).message)
    }
  }
  return (
    <>
      <Header p={p} />
      <div className="job-row">
        <button className="primary" disabled={!ready} onClick={() => act(true)}>
          <ClipboardCheck size={16} />
          Approve estimate
        </button>
        <button className="secondary" onClick={() => act(false)}>
          Save draft
        </button>
        <button
          className="secondary"
          onClick={() => jump?.({ kind: 'quote', id: '', message: '', blocking: false })}
        >
          Edit materials & stock
        </button>
        <span role="status">{message}</span>
      </div>
      <LineTable p={p} jump={jump} />
      <h3>
        Materials Check · {checks.length} item{checks.length === 1 ? '' : 's'}
      </h3>
      {!checks.length && <p>No outstanding checks.</p>}
      <div className="check-list">
        {checks.map((c, i) => (
          <button key={i} onClick={() => jump?.(c)}>
            <span className={c.blocking ? 'required' : ''}>
              {c.blocking ? 'Required' : 'Review'}
            </span>
            {c.message}
            <ArrowRight size={15} />
          </button>
        ))}
      </div>
      <h3>Approvals</h3>
      {p.job.approvals
        ?.slice()
        .reverse()
        .map((a) => (
          <details key={a.id}>
            <summary>
              {p.job.layouts.find((v) => v.id === a.layout)?.name} · R{a.revision} ·{' '}
              {a.date.slice(0, 16)} · {a.currency} {fmt(a.subtotal)}
            </summary>
            <LineTable p={p} lines={a.lines} report />
            <details>
              <summary>Stored assumptions</summary>
              <pre>{JSON.stringify(JSON.parse(a.inputs), null, 2)}</pre>
            </details>
          </details>
        ))}
    </>
  )
}
export function Materials({ p, save, report = false, book, jump }: Context) {
  const { lines, checks, iso } = bill(p),
    list = products(p)
  const j = p.job,
    l = active(p)
  const keys = new Set([...lines.map((r) => r.key), ...Object.keys(j.quotes)])
  const [extra, set] = useState('')
  if (extra) keys.add(extra)
  return (
    <>
      <Header p={p} />
      {!report && (
        <div className="job-row">
          <button
            className="primary"
            onClick={() => jump?.({ kind: 'plan', id: 'check', message: '', blocking: false })}
          >
            Materials Check <ArrowRight size={15} />
          </button>
          <label>
            Currency
            <select
              disabled={!!j.approvals?.length || movements(p).some((m) => m.project === p.id)}
              value={iso}
              onChange={(e) =>
                save({
                  ...p,
                  job: {
                    ...j,
                    currency: e.target.value,
                    quotes: Object.fromEntries(
                      Object.entries(j.quotes).map(([k, q]) => [k, { currency: iso, ...q }]),
                    ),
                  },
                })
              }
            >
              {currencies.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <button
            className="secondary"
            onClick={() => document.getElementById('stock-')?.scrollIntoView({ block: 'start' })}
          >
            Opening counts · {j.stock.rows.length}
          </button>
          <button
            className="secondary"
            onClick={() => document.getElementById('movement')?.scrollIntoView({ block: 'center' })}
          >
            Record movement
          </button>
        </div>
      )}
      {!report && <Exchange p={p} save={save} />}
      <LineTable p={p} report={report} jump={jump} />
      {!lines.length && (
        <p>
          No installed quantities yet. Accept a mapped length or add an assembly in System View.
        </p>
      )}
      <p>
        Required quantities count installed components once. Usable stock includes this layout’s
        reservations. Surplus is the extra amount delivered after rounding the net order.
      </p>
      {!report && (
        <>
          <details>
            <summary>Reference quantities · excluded from purchases</summary>
            <p>
              {l.page ? 'Source estimate · ' + alternatives[l.page - 1]?.hdpe + ' HDPE' : ''}{' '}
              Catalog run counts are illustrative.
            </p>
            {l.page > 0 && alternatives[l.page - 1] && (
              <>
                <p>
                  {['Ball valves', 'Quick-action valves', 'Tees', 'Elbows']
                    .map((k, i) => k + ' · ' + alternatives[l.page - 1].counts[i])
                    .join(' / ')}
                </p>
                <p>
                  LDPE · ~900 m · {ldpe.map((s, i) => 'S' + (i + 1) + ' · ' + s).join(' / ')}. Check
                  S4 before use.
                </p>
              </>
            )}
            {p.items.map((i) => (
              <p key={i.id}>
                {resolve(i).title} · {resolve(i).runs} catalog runs
              </p>
            ))}
            {l.features.filter(line).map((f) => (
              <p key={f.id}>
                {f.name} · {f.origin} · {measured(l, f)?.toFixed(2) ?? 'Uncalibrated'}{' '}
                {l.calibration ? 'm' : ''} {f.notes}
              </p>
            ))}
          </details>
          <h3>Allowances & supplier quotes</h3>
          <p>
            Enter allowances in metres or pieces. Choose the purchase unit, conversion and price
            basis. Prices of zero are valid.
          </p>
          {[...keys].map((key) => {
            const product = list.get(key)
            if (product) return <QuoteEditor key={key} p={p} save={save} product={product} />
            return (
              <div key={key} id={'quote-' + key}>
                <b>{key} · review legacy quote</b>
                <p>{JSON.stringify(j.quotes[key])}</p>
                <select
                  aria-label="Remap legacy quote"
                  value=""
                  onChange={(e) => {
                    const sku = e.target.value
                    if (!sku || (j.quotes[sku] && !confirm('Replace the existing quote?'))) return
                    const quotes = { ...j.quotes, [sku]: { ...j.quotes[key], label: key } }
                    delete quotes[key]
                    save({ ...p, job: { ...j, quotes } })
                  }}
                >
                  <option value="">Choose SKU</option>
                  {[...list.keys()].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
            )
          })}
          <label>
            Add catalog quote
            <select value={extra} onChange={(e) => set(e.target.value)}>
              <option value="">Select another SKU</option>
              {[...list.keys()].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </>
      )}
      <StockTable p={p} save={save} report={report} book={book} />
      {report ? (
        <>
          <h3>Materials Check</h3>
          {checks.map((c, i) => (
            <p key={i}>
              {c.blocking ? 'Required' : 'Review'} · {c.message}
            </p>
          ))}
          <Closeout p={p} save={save} report />
        </>
      ) : (
        <MovementForm p={p} save={save} />
      )}
    </>
  )
}
