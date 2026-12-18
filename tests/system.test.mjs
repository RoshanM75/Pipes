import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  analyze,
  applyVariant,
  install,
  estimate,
  readProjects,
  resolve,
  route,
} from '../src/system.ts'
const add = (index) => install({ index, backup: false, normal: false }, {})
test('a single tee run has five installed parts, its selected path respects the gate', () => {
  const tee = add(5)
  assert.equal(resolve(tee).runs, 89)
  assert.equal(estimate([tee]).lines.length, 5)
  tee.valves['gate-take'] = false
  tee.terminal = 'through'
  assert.equal(route(tee).blocked, false)
  tee.terminal = 'drip'
  assert.equal(route(tee).blocked, true)
  const b = applyVariant(tee, true, false)
  assert.equal(b.terminal, 'drip')
  assert.deepEqual(b.valves, {})
  assert.ok(estimate([b]).lines.some((l) => l.part.mesh === 'barb'))
})
test('installed route recomputes only from entered dimensions and prices', () => {
  const pump = add(2),
    s = { flow: '12', rise: '2', head: '15' }
  assert.ok(analyze([pump], s).missing.length)
  pump.inputs = {
    line: { bore: '16', length: '20', price: '3', friction: '0.02' },
    mta: { price: '4', bore: '16', loss: '0.4' },
  }
  const result = analyze([pump], s)
  assert.equal(result.missing.length, 0)
  const speed = 12 / 60000 / (Math.PI * 0.008 ** 2)
  assert.ok(Math.abs(result.remaining - (13 - ((25 + 0.4) * speed ** 2) / (2 * 9.80665))) < 1e-8)
  assert.equal(estimate([pump]).subtotal, 64)
  const b = applyVariant(pump, true, false)
  assert.equal(estimate([b]).subtotal, 60)
  assert.equal(estimate([b]).missing, 2)
  assert.equal(analyze([b], s).remaining, undefined)
  assert.equal(b.inputs.line.length, '20')
  assert.equal(pump.backup, false)
  const book = readProjects(null)
  book.projects[0].items = [b]
  assert.deepEqual(readProjects(JSON.stringify(book)), JSON.parse(JSON.stringify(book)))
})
