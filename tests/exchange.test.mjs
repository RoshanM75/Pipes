import test from 'node:test'
import assert from 'node:assert/strict'
import { newWork, csv, loadBook, active } from '../src/workspace.ts'
import { applyRows, inspect, sheets, parseCSV, headers } from '../src/exchange.ts'
import { bill } from '../src/purchasing.ts'
import { feature } from '../src/traces.ts'
import { accept } from '../src/routing.ts'

const sku = 'HDPE-20MM'
const stock = ['HDPE-20MM', 'West store', 'roll', '2', '10']
const q = [sku, 'Line', 'roll', '25', 'roll', 'SGD', 'Co', '2026-10-03', '12']
function project() {
  let p = newWork('East')
  const f = feature('HDPE main', [
    [0, 0],
    [1, 1],
  ])
  f.size = '20 mm'
  active(p).features = [f]
  return accept(p, f, '80', 'Verified')
}
test('CSV handles multiline, quoting, formula-like labels and invalid structure', () => {
  const rows = [
    ['a', 'b'],
    ['a"b', 'a,\nb'],
  ]
  assert.deepEqual(parseCSV(csv(rows)), rows)
  assert.match(csv([[' =2+2', '@calc', '+4', '-5']]), /\' =2\+2.*\'@calc.*\'\+4.*\'-5/)
  for (const bad of ['"a', '"bad"b', 'z"a', Array(45).join(','), '\x00'])
    assert.throws(() => parseCSV(bad))
  assert.throws(() => inspect(project(), 'Stock', [['Part'], stock]))
})
test('atomic stock imports validate counts, require duplicate confirmation and protect posted values', () => {
  const p = project(),
    raw = JSON.stringify(p)
  const grid = [
    headers.Stock,
    stock,
    stock,
    ['Microdripper', 'Drips', 'pcs', '3', ''],
    ['UNKNOWN', '?', 'pcs', '1', ''],
    [sku, 'Line', 'roll', '2.5', '10'],
  ]
  const rows = inspect(p, 'Stock', grid)
  assert.match(rows[0].reason, /Duplicate/)
  assert.match(rows[2].error, /Unknown/)
  assert.match(rows[4].error, /quantity/)
  const apply = (ids, confirm = false) =>
    applyRows(p, 'Stock', grid, rows, ids, confirm, 'stock.csv')
  assert.throws(() => apply([0]))
  assert.throws(() => apply([0, 4], true))
  assert.equal(JSON.stringify(p), raw)
  const next = apply([0], true)
  assert.equal(bill(next).lines[0].available, 20)
  assert.equal(inspect(next, 'Stock', [headers.Stock, stock])[0].confirm, true)
  assert.throws(() => applyRows(next, 'Stock', grid, rows, [0], true, 'stock.csv'))
  const file = sheets(next).Stock.map((r) => r.map(String))
  assert.match(inspect(next, 'Stock', file)[0].error, /unchanged/)
  file[2][3] = '21'
  const revised = inspect(next, 'Stock', file)
  assert.equal(revised[0].confirm, true)
  assert.equal(
    applyRows(next, 'Stock', file, revised, [0], true, 'updated.xlsx').job.stock.rows[0].quantity,
    21,
  )
  assert.equal(next.job.stock.rows[0].quantity, 20)
})
test('quote validation, literal price, duplicates, round trip, revision and subtotal', () => {
  const p = project()
  const change = (i, s) => q.map((v, k) => (k === i ? s : v))
  const grid = [
    headers.Quotes,
    q,
    q,
    change(7, '2026-02-29'),
    change(2, 'pcs'),
    change(5, 'USD'),
    change(8, '=1+4'),
    change(8, '-1'),
    change(8, ''),
  ]
  const rows = inspect(p, 'Quotes', grid)
  assert.ok(rows.slice(2).every((r) => r.error))
  assert.throws(() => applyRows(p, 'Quotes', grid, rows, [0, 1], true, 'file'))
  const next = applyRows(p, 'Quotes', grid, rows, [0], true, 'file')
  const tables = sheets(next)
  assert.deepEqual(Object.keys(tables), [
    'Bill of Materials',
    'Stock',
    'Quotes',
    'Purchase List',
    'Materials Check',
    'Closeout',
  ])
  for (const data of Object.values(tables)) {
    assert.equal(data[0][9], active(p).rev)
    assert.equal(data[0][15], 48)
  }
  assert.equal(tables.Quotes[2][8], 12)
  assert.match(
    inspect(
      next,
      'Quotes',
      tables.Quotes.map((row) => row.map(String)),
    )[0].error,
    /unchanged/,
  )
  assert.equal(
    bill(loadBook(JSON.stringify({ version: 1, active: p.id, projects: [next] })).projects[0])
      .subtotal,
    48,
  )
})
