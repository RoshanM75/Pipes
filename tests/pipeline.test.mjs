import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pipeline, partsById, portsAt, outlets, flowRoutes, layout } from '../src/pipelineData.ts'

test('one run has five pipes, one MTA, one manifold and four FTAs in source order', () => {
  assert.equal(pipeline.runs, 1)
  assert.equal(pipeline.parts.length, 11)
  assert.equal(Object.keys(partsById).length, 11)
  assert.equal(pipeline.parts.filter((p) => p.mesh === 'pipe').length, 5)
  assert.deepEqual(
    pipeline.steps.map((s) => s.targets.map((id) => partsById[id].mesh)),
    [['mta'], ['manifold'], ['fta', 'fta', 'fta', 'fta']],
  )
  const endpoints = new Set()
  for (const { from, to } of pipeline.links) {
    for (const endpoint of [from, to]) {
      const key = endpoint.join('/')
      assert.ok(!endpoints.has(key), key)
      endpoints.add(key)
    }
    const pair = [from, to]
      .map(([part, port]) => partsById[part].ports[port].type)
      .sort()
      .join('/')
    assert.ok(['compression/pipe', 'female/male'].includes(pair))
  }
})

for (const fraction of [0, 0.27, 0.5, 0.89, 1]) {
  test('every gap follows its port axes at ' + fraction * 100 + '%', () => {
    const at = layout(pipeline, fraction)
    assert.equal(Object.keys(at).length, pipeline.parts.length)
    assert.deepEqual(at.manifold, [0, 0, 0])
    for (const { from, to } of pipeline.links) {
      const a = portsAt(from, at),
        b = portsAt(to, at)
      const axis = partsById[from[0]].ports[from[1]].axis
      const opposite = partsById[to[0]].ports[to[1]].axis
      axis.forEach((n, j) => {
        assert.ok(n === -opposite[j])
        assert.ok(Math.abs(b[j] - a[j] - n * 1.65 * fraction) < 1e-10)
      })
    }
  })
}

test('all sixteen valve combinations route the correct inlet and outlet flows', () => {
  for (let mask = 0; mask < 16; mask++) {
    const gates = Object.fromEntries(outlets.map((o, i) => [o.id, Boolean(mask & (1 << i))]))
    const active = flowRoutes(pipeline, gates)
    for (const link of pipeline.links) {
      const branch = outlets.find((o) => o.fitting === link.to[0] || o.pipe === link.to[0])
      assert.equal(active.has(link), branch ? gates[branch.id] : mask !== 0)
    }
  }
})
