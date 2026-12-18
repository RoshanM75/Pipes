import test from 'node:test'
import assert from 'node:assert/strict'
import { install } from '../src/system.ts'
import {
  loadBook,
  duplicate,
  backup,
  restore,
  newWork,
  result,
  stateOf,
  usable,
  materials,
} from '../src/workspace.ts'
import { cases, stockRows } from '../src/sources.ts'
test('pre-workspace book is read without overwriting it, nested copies and restores stay independent', () => {
  const old =
    '{"version":1,"active":"old","projects":[{"id":"old","name":"Legacy","items":[],"scenarios":[{"head":"7"},{}]}]}'
  const p = loadBook(old).projects[0],
    clone = duplicate(p)
  clone.scenarios[0].head = '9'
  assert.equal(p.scenarios[0].head, '7')
  assert.notEqual(p.id, clone.id)
  assert.throws(() => loadBook(old.replace('[]', '[{}]')))
  assert.equal(JSON.parse(old).projects[0].job, undefined)
  p.job.files.push({ id: 'ref', name: 'map.pdf' })
  const saved = restore(backup(p))
  assert.equal(saved.job.files[0].missing, true)
  assert.throws(() => restore(backup(p).replace('"rev": 1', '"rev": 0')))
  assert.throws(() => restore('{"format":"pipes.job","version":2}'))
})
test('unconfirmed counts and possible duplicate elbows remain separate', () => {
  const p = newWork('Example', true),
    rows = p.job.stock.rows
  assert.equal(stockRows.length, 28)
  assert.equal(cases[4].subtotal, 'Hcase 4')
  assert.equal(cases[4].real, '52.8125')
  const elbows = rows.filter((r) => r.name.includes('Female') && r.name.includes('Elbow'))
  assert.deepEqual(
    elbows.map((r) => [r.page, r.quantity]),
    [
      [8, 9],
      [10, 9],
    ],
  )
  for (const r of elbows) r.sku = 'elbow'
  assert.equal(usable(rows, 'elbow'), 0)
  for (const r of elbows) r.accepted = true
  assert.equal(usable(rows, 'elbow'), 9)
  elbows[1].combined = true
  assert.equal(usable(rows, 'elbow'), 18)
})
test('snapshots preserve live numbers and relevant changes invalidate them', () => {
  const p = newWork('A'),
    i = install({ index: 2, backup: false, normal: false }, {})
  p.items = [i]
  i.inputs = {
    line: { length: '9', price: '1', friction: '0.02', bore: '16' },
    mta: { price: '3', loss: '0.2', bore: '16' },
  }
  p.scenarios[0] = { head: '20', flow: '5', rise: '0' }
  for (const row of materials(p)) p.job.quotes[row.key] = { price: '3', date: '2026-09-01' }
  const saved = result(p, 0, true),
    cost = result(p, -1)
  assert.equal(stateOf(p, saved), 'Current')
  assert.equal(stateOf(p, cost), 'Current')
  p.job.stock.date = '2026-10-01'
  assert.equal(stateOf(p, cost), 'Stale')
  assert.equal(stateOf(p, saved), 'Current')
  p.scenarios[0].flow = '12'
  assert.equal(stateOf(p, saved), 'Stale')
  assert.equal(JSON.parse(saved.inputs).scenario.flow, '5')
})
