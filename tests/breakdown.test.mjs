import { test } from 'node:test'
import assert from 'node:assert/strict'
import { breakdown, loosePart, pose } from '../src/breakdown.ts'
import { catalog } from '../src/catalog.ts'
import { shapes } from '../src/pipelineData.ts'
test('elbow has one removable group, body, thread and passage stay assembled', () => {
  const part = catalog(6).parts.find((p) => p.id === 'junction')
  const d = breakdown(part)
  assert.deepEqual(d.pages, [8, 10])
  assert.ok(d.pieces.some((p) => p.style === 'thread'))
  assert.deepEqual(
    d.pieces.filter((p) => p.travel).map((p) => p.style),
    ['nut', 'grip', 'seal'],
  )
  for (const p of d.pieces.filter((p) => !p.travel)) assert.deepEqual(pose(p, 100), pose(p, 0))
  assert.deepEqual(
    breakdown(catalog(3, false, true).parts.find((p) => p.mesh === 'fta')).pages,
    [6, 7],
  )
})
test('tee separation follows the individual run axes and leaves the branch thread fixed', () => {
  const d = breakdown(catalog(5).parts.find((p) => p.mesh === 'tee'))
  const nuts = d.pieces.filter((p) => p.style === 'nut')
  assert.equal(nuts.length, 2)
  assert.equal(pose(nuts[0], 100)[0], -pose(nuts[1], 100)[0])
  assert.equal(d.pieces.find((p) => p.style === 'thread').travel, 0)
  const equal = breakdown(loosePart('tee', 'Equal tee', '20 mm'))
  assert.equal(equal.pieces.filter((p) => p.style === 'nut').length, 3)
  assert.ok(
    pose(
      equal.pieces.find((p) => p.id === 'Branch-nut'),
      100,
    )[2] > 2,
  )
})
test('registry returns stable piece IDs for all shapes, unknowns show ports only', () => {
  for (const [key, name] of Object.entries(shapes)) {
    const d = breakdown(loosePart(key, name, '20 mm'))
    assert.equal(new Set(d.pieces.map((v) => v.id)).size, d.pieces.length)
    for (const piece of d.pieces) assert.ok(pose(piece, 50).every(Number.isFinite))
  }
  assert.ok(breakdown(loosePart('pipe', 'LDPE pipe', '16 mm')).pieces.every((v) => !v.travel))
  assert.ok(
    breakdown(loosePart('filter', 'Filter', '')).pieces.every(
      (v) => v.status === 'Details unavailable',
    ),
  )
})
