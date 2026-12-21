import test from 'node:test'
import assert from 'node:assert/strict'
import { install, applyVariant } from '../src/system.ts'
import {
  active,
  backup,
  restore,
  loadBook,
  newWork,
  editLayout,
  duplicate,
} from '../src/workspace.ts'
import { feature } from '../src/traces.ts'
import { accept } from '../src/routing.ts'
import {
  amount,
  calculate,
  bill,
  approve,
  balance,
  remaining,
  join,
  replaceWork,
  post,
  reconcile,
  closePeriod,
  ledger,
} from '../src/purchasing.ts'

const price = {
  unit: 'roll',
  pack: '25',
  basis: 'roll',
  date: '2026-11-04',
  price: '12',
  currency: 'SGD',
}
const sku = 'HDPE-20MM'
function example() {
  let p = newWork('West')
  const f = feature(
    'HDPE main',
    [
      [1, 1],
      [8, 8],
    ],
    'shared',
    'Pump line',
  )
  f.size = '20 mm'
  active(p).features = [f]
  p = accept(p, f, '80', 'Surveyed')
  p.job.stock.rows.push({
    id: 'a',
    name: '20 mm main',
    sku,
    quantity: 20,
    accepted: true,
    combined: false,
    page: 0,
    file: 'Count',
  })
  p.job.quotes[sku] = price
  return p
}
test('order rounding after stock, pack basis, pricing, legitimate zero and unknowns', () => {
  const calc = (stock, q = {}) => calculate(80, stock, 'm', { ...price, ...q }, 'SGD')
  const a = calc(20)
  assert.deepEqual([a.buy, a.count, a.surplus, a.delivered, a.cost], [60, 3, 15, 75, 36])
  assert.equal(calc(20, { basis: 'm' }).cost, 900)
  assert.equal(calc(20, { price: '0' }).cost, 0)
  assert.equal(calc(80, { price: '', date: '' }).cost, 0)
  for (const q of [
    { pack: '' },
    { pack: '0' },
    { unit: 'pcs' },
    { currency: 'EUR' },
    { price: '' },
    { price: '-1' },
    { date: '2025-02-29' },
  ])
    assert.ok(calc(20, q).errors.length)
  assert.equal(
    calculate(8, 1, 'pcs', { ...price, unit: 'pack', pack: '3', basis: 'pack' }, 'SGD').cost,
    36,
  )
  assert.ok(
    calculate(8, 1, 'pcs', { ...price, unit: 'pack', pack: '3.4', basis: 'pack' }, 'SGD').errors
      .length,
  )
  assert.equal(amount('', 'm'), undefined)
  assert.equal(amount('0', 'pcs'), 0)
})
test('assembly and map share one quantity while applied fittings change', () => {
  const p = example(),
    item = install({ index: 5, backup: false, normal: false }, {})
  item.inputs = { main: { length: '2' }, through: { length: '3' }, drip: { length: '5' } }
  p.items.push(item)
  const f = feature('HDPE main', [
    [0, 0],
    [1, 1],
  ])
  f.part = 'main'
  f.instance = item.id
  active(p).features.push(f)
  const before = bill(p)
  assert.equal(before.lines.find((x) => x.key === sku).needed, 85)
  assert.ok(before.lines.find((x) => x.key === sku).sources.some((s) => s.map.includes(f.id)))
  p.items[1] = applyVariant(item, true, false)
  const after = bill(p)
  assert.equal(after.lines.find((x) => x.key === sku).needed, 85)
  assert.equal(after.lines.filter((r) => !before.lines.some((s) => s.key === r.key)).length, 1)
})
test('approval is reproducible after layout and quote changes, snapshots validate on restore', () => {
  const p = approve(example())
  const saved = p.job.approvals[0]
  assert.equal(saved.subtotal, 36)
  assert.equal(saved.lines.length, 1)
  const next = accept(p, active(p).features[0], '100', 'Survey')
  next.job.quotes = { [sku]: { ...price, price: '20' } }
  assert.equal(bill(next).subtotal, 80)
  assert.equal(saved.subtotal, 36)
  assert.equal(saved.lines[0].needed, 80)
  assert.ok(active(next).rev > saved.revision)
  assert.equal(restore(backup(next)).job.approvals[0].subtotal, 36)
  const bad = JSON.parse(backup(next))
  bad.project.job.approvals[0].subtotal = 11
  assert.throws(() => restore(JSON.stringify(bad)))
  const draft = editLayout(p, {
    ...active(p),
    features: [
      feature('HDPE main', [
        [0, 0],
        [1, 1],
      ]),
    ],
  })
  assert.throws(() => approve(draft))
})
const move = (p, type, quantity, ref = '', extra = {}) => ({
  type,
  sku,
  quantity,
  unit: 'm',
  project: p.id,
  layout: p.job.active,
  ref,
  note: '',
  id: crypto.randomUUID(),
  time: new Date().toISOString(),
  currency: 'SGD',
  ...extra,
})
test('two projects share stock, reserve and post once with matched returns and partial closeout', () => {
  const a = approve(example()),
    b = newWork('East')
  let book = { version: 1, active: a.id, projects: [a, b] }
  book = replaceWork(book, join(a, book))
  book = replaceWork({ ...book, active: b.id }, join(b, book))
  let [west, east] = book.projects
  const reserve = move(west, 'Reserve', 15)
  west = post(west, reserve)
  assert.equal(post(west, reserve), west)
  assert.throws(() => post(west, { ...reserve, quantity: 16 }))
  book = replaceWork({ ...book, active: a.id }, west)
  east = book.projects[1]
  assert.equal(balance(east, sku, 'm').free, 5)
  assert.equal(balance(west, sku, 'm').available, 20)
  assert.throws(() => post(east, move(east, 'Issue', 6)))
  assert.throws(() => post(east, move(east, 'Issue', 4, reserve.id)))
  const issue = move(west, 'Issue', 10, reserve.id)
  west = post(west, issue)
  assert.equal(remaining(reserve, ledger(west)), 5)
  west = post(west, move(west, 'Return', 4, issue.id))
  assert.throws(() => post(west, move(west, 'Return', 7, issue.id)))
  west = post(west, move(west, 'Receipt', 75, '', { cost: 36 }))
  west = post(west, move(west, 'Release', 5, reserve.id))
  assert.equal(balance(west, sku, 'm').onHand, 89)
  const ap = west.job.approvals[0]
  const row = reconcile(west, ap)[0]
  assert.deepEqual(
    [row.purchased, row.cost, row.issued, row.returned, row.used, row.variance],
    [75, 36, 10, 4, 6, -74],
  )
  const records = ledger(west).map((m) => m.id)
  west = closePeriod(west, ap.id, 'Partial', 'one zone')
  assert.equal(closePeriod(west, ap.id, 'Partial', 'one zone'), west)
  west = closePeriod(west, ap.id, 'Reopened', '')
  assert.deepEqual(
    ledger(west).map((m) => m.id),
    records,
  )
  assert.equal(restore(backup(west)).job.closings.length, 2)
  const copied = duplicate(west)
  assert.equal(copied.job.shared, false)
  book = replaceWork(book, west)
  assert.equal(loadBook(JSON.stringify(book)).projects[1].job.moves.length, records.length)
})
test('legacy mappings migrate without rewriting source rows or accepting unmatched SKUs', () => {
  const p = example()
  p.job.stock.rows[0].sku = 'HDPE inlet pipe · 20 mm'
  p.job.stock.rows.push({ ...p.job.stock.rows[0], id: 'b', sku: 'Unknown' })
  const raw = JSON.stringify({ version: 1, active: p.id, projects: [p] })
  const next = loadBook(raw).projects[0]
  assert.equal(next.job.stock.rows[0].sku, sku)
  assert.equal(next.job.stock.rows[1].sku, 'Unknown')
  assert.equal(bill(next).ready, false)
  assert.equal(bill(next).lines[0].available, 20)
  assert.match(raw, /inlet pipe/)
})
test('joining a live inventory preserves the earlier private ledger and never adds private balances', async () => {
  const { protectHistory, movements } = await import('../src/purchasing.ts')
  const a = example()
  let other = approve(example())
  other = post(other, move(other, 'Receipt', 3, '', { cost: 7 }))
  other = post(other, move(other, 'Issue', 1))
  other = closePeriod(other, other.job.approvals[0].id, 'Partial', 'front')
  let book = { active: a.id, version: 1, projects: [a, other] }
  book = replaceWork(book, join(a, book))
  book.active = other.id
  assert.throws(() => join(post(other, move(other, 'Reserve', 1)), book))
  const combined = join(other, book)
  const updated = replaceWork(book, combined)
  protectHistory(book, updated)
  assert.equal(balance(combined, sku, 'm').onHand, 20)
  assert.equal(combined.job.privateHistory.length, 2)
  assert.equal(combined.job.retained.id, other.job.stock.id)
  const after = post(combined, move(combined, 'Issue', 2))
  const reloaded = loadBook(JSON.stringify(replaceWork(updated, after))).projects[1]
  assert.equal(movements(reloaded).length, 3)
  assert.equal(reconcile(reloaded, reloaded.job.approvals[0])[0].issued, 3)
  assert.equal(balance(reloaded, sku, 'm').onHand, 18)
  assert.equal(restore(backup(reloaded)).job.closings.length, 1)
  const silent = structuredClone(updated)
  silent.projects[1].job.privateHistory[0].quantity = 999
  assert.throws(() => protectHistory(updated, silent))
})
test('movement scope, stock replay and historical totals are validated on restore', () => {
  const p = approve(example())
  const v = post(p, move(p, 'Issue', 1))
  for (const edit of [
    { project: 'fake' },
    { layout: 'fake' },
    { quantity: 200 },
    { sku: 'fantasy' },
    { unit: 'pcs' },
    { ref: 'random' },
  ]) {
    const bad = JSON.parse(backup(v))
    Object.assign(bad.project.job.moves[0], edit)
    assert.throws(() => restore(JSON.stringify(bad)))
  }
})
