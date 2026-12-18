import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accept, draw, junction, measured, position, path } from '../src/routing.ts'
import { install } from '../src/system.ts'
import { feature } from '../src/traces.ts'
import {
  active,
  newWork,
  editLayout,
  switchLayout,
  stateOf,
  result,
  materials,
  backup,
  restore,
  duplicateLayout,
} from '../src/workspace.ts'
test('four traced alternatives keep accepted lengths isolated and preserve evidence', () => {
  let p = newWork('S2S', true)
  const plans = p.job.layouts
  assert.deepEqual(
    plans.map((l) => l.features.filter((f) => f.kind === 'Ball valve').length),
    [10, 10, 13, 11],
  )
  assert.deepEqual(
    plans.map((l) => l.features.filter((f) => f.kind === 'Quick-action valve').length),
    [14, 20, 21, 16],
  )
  const last = plans[3]
  assert.ok(last.features.some((f) => f.name === 'Proposed tank connection'))
  assert.equal(last.features.filter((f) => f.name.startsWith('Red-')).length, 2)
  p = switchLayout(p, last.id)
  const f = last.features.find((f) => f.name === 'Red-blue main to end')
  p = accept(p, { ...f, size: '20 mm' }, '23', 'Surveyed')
  const id = p.items[0].id
  assert.equal(materials(p)[0].needed, 23)
  const saved = result(p, -1)
  p = editLayout(p, { ...active(p), dx: 40, opacity: 0.2 }, false)
  assert.equal(materials(p)[0].needed, 23)
  assert.equal(stateOf(p, saved), 'Missing inputs')
  p = accept(
    p,
    active(p).features.find((v) => v.id === f.id),
    '24',
    'Field measurement',
  )
  assert.equal(p.items[0].id, id)
  assert.equal(stateOf(p, saved), 'Stale')
  p = switchLayout(p, plans[1].id)
  assert.equal(p.items.length, 0)
  p = restore(backup(p))
  p = switchLayout(p, last.id)
  assert.equal(materials(p)[0].needed, 24)
  const clone = duplicateLayout(p)
  clone.job.layouts.at(-1).system.items[0].inputs.run.length = '7'
  assert.equal(materials(p)[0].needed, 24)
})
test('crossings need an explicit junction, calibration and GPS require controls', () => {
  let p = newWork('local')
  const first = feature('HDPE main', [
    [0, 50],
    [100, 50],
  ])
  const l = active(p)
  const other = draw(
    { ...l, features: [first] },
    feature('LDPE lateral', [
      [50, 0],
      [50, 100],
    ]),
  )
  assert.notEqual(other.from, first.from)
  p = editLayout(p, { ...l, features: [first, other] })
  assert.equal(active(p).features.length, 2)
  p = junction(p, [50, 50])
  const lines = active(p).features
  assert.equal(lines.length, 5)
  assert.equal(lines.filter((f) => [f.from, f.to].includes(lines.at(-1).id)).length, 4)
  assert.equal(measured(l, first), undefined)
  l.calibration = { a: [0, 0], b: [100, 0], metres: 35, source: 'survey fixture' }
  assert.equal(measured(l, first), 35)
  assert.doesNotMatch(position(l, [0, 0]), /°/)
  l.calibration.geo = { lat: 2, lon: 102, bearing: 90 }
  assert.match(position(l, [0, 0]), /2.000000°, 102.000000°/)
})
test('selected branch uses one shared main and excludes parallel demand', () => {
  let p = newWork('path')
  for (const [i, pts] of [
    [
      [0, 0],
      [10, 0],
    ],
    [
      [10, 0],
      [20, 0],
    ],
    [
      [10, 0],
      [10, 20],
    ],
  ].entries()) {
    const f = draw(
      active(p),
      { ...feature('HDPE main', pts), size: '20 mm', elevation: '1' },
      true,
      1,
    )
    p = editLayout(p, { ...active(p), features: [...active(p).features, f] })
    p = accept(p, f, String(i + 1), 'Surveyed')
  }
  const selected = path(p, { destination: active(p).features[2].id })
  assert.equal(selected.items.length, 2)
  assert.equal(selected.rise, 2)
  assert.equal(materials(p)[0].needed, 6)
})

test('a scenario can close an installed valve without changing the other scenario', () => {
  const p = newWork('gates'),
    tee = install({ index: 5, backup: false, normal: false }, {})
  tee.terminal = 'drip'
  p.items = [tee]
  const closed = { gates: { [tee.id]: { 'gate-take': false } } }
  assert.equal(path(p, closed).items[0].valves['gate-take'], false)
  assert.equal(path(p, {}).items[0].valves['gate-take'], true)
  assert.equal(tee.valves['gate-take'], true)
})
