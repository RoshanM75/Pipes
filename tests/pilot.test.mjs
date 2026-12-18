import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  devices,
  fields,
  findRun,
  groups,
  hdpeEstimate,
  isTerminal,
  junctions,
  ldpeTotal,
  pilotProject,
  runs,
  sheets,
  upstream,
} from '../src/pilot.ts'
import { active, backup, line, linked, restore } from '../src/workspace.ts'
import { mappedPart } from '../src/breakdown.ts'
import { accept } from '../src/routing.ts'

test('Section B keeps the eight handwritten groups, HDPE allowance and original sheets distinct', () => {
  assert.deepEqual(
    groups.map((g) => [g.metres, g.rows.length]),
    [
      [17, 3],
      [20, 10],
      [12, 6],
      [15, 6],
      [18, 8],
      [11, 6],
      [11, 2],
      [13, 7],
    ],
  )
  assert.deepEqual(
    fields.map((f) => ldpeTotal(f.id)),
    [251, 162, 210, 113],
  )
  assert.equal(ldpeTotal(), 736)
  assert.equal(hdpeEstimate, 297)
  const laterals = runs.filter((r) => r.role === 'lateral')
  assert.equal(laterals.length, 48)
  assert.equal(
    laterals.reduce((n, r) => n + r.metres, 0),
    736,
  )
  assert.ok(runs.every((r) => r.metres === undefined || r.role === 'lateral'))
  assert.equal(sheets.length, 3)
  for (const s of sheets)
    assert.equal(
      readFileSync(new URL('../public/' + s.file, import.meta.url)).toString('ascii', 8, 12),
      'WEBP',
    )
})

test('all 48 rows trace through four linked tanks and the provisional field link without service or opposite headers', () => {
  const points = new Map([...devices.map((d) => [d.id, d.xy]), ...junctions])
  assert.equal(devices.filter((d) => d.kind === 'Tank').length, 4)
  assert.equal(new Set(runs.map((r) => r.id)).size, runs.length)
  for (const r of runs) {
    assert.deepEqual(r.points[0], points.get(r.from))
    assert.deepEqual(r.points.at(-1), points.get(r.to))
    assert.ok(r.points.every((pt) => pt.length === 2 && pt.every(Number.isFinite)))
    if (r.role !== 'lateral') continue
    const path = upstream(r.id)
    assert.deepEqual(
      [...path].filter((id) => ['T4', 'T3', 'T2', 'T1', 'source'].includes(id)),
      ['T4', 'T3', 'T2', 'T1', 'source'],
    )
    for (const node of [
      'socket',
      'bend',
      'pump',
      'pressure',
      'sand',
      'filtered',
      'manifold',
      'handoff',
      'entry',
      'west',
    ])
      assert.ok(path.has(node), r.id + ' via ' + node)
    assert.ok([...path].every((id) => !['service', 'far'].includes(findRun(id)?.role)))
    assert.equal(path.has('centre'), ['B2', 'B4'].includes(r.zone))
  }
  assert.deepEqual(
    runs.filter((r) => r.role === 'service').map((r) => [r.from, r.to]),
    [
      ['T4', 'drain'],
      ['T4', 'overflow'],
      ['sand', 'overflow'],
      ['overflow', 'drain'],
      ['drain', 'discharge'],
    ],
  )
  assert.equal(isTerminal(findRun('B1-01'), false), true)
  assert.equal(isTerminal(findRun('B1-02'), false), false)
})

test('editable pilot restores independently, shares junction IDs and has no accepted stock or lengths', () => {
  const p = pilotProject()
  const copy = restore(backup(p))
  assert.notEqual(copy.id, p.id)
  const features = active(copy).features
  assert.deepEqual(features, active(p).features)
  assert.equal(copy.items.length, 0)
  assert.ok(
    features.every((f) => !f.confirmed && !linked(copy, f).length && f.status === 'Planned'),
  )
  assert.equal(features.filter(line).length, runs.length)
  const feature = (id) => features.find((f) => f.id === id)
  assert.equal(mappedPart(feature('socket')).mesh, 'reducer')
  assert.equal(mappedPart(feature('bend')).mesh, 'elbow')
  assert.equal(mappedPart(feature('T3')).mesh, 'tank')
  assert.equal(feature('handoff').from, 'manifold')
  assert.equal(feature('B4-01').from, feature('H-B4-01').to)
  assert.match(feature('B4-01').notes, /11 m/)
  const edited = accept(copy, { ...feature('B4-01'), size: '16 mm' }, '10.4', 'Field measurement')
  assert.equal(edited.items.length, 1)
  assert.equal(p.items.length, 0)
  assert.equal(active(p).rev, 1)
  assert.equal(findRun('B4-01').metres, 11)
})
