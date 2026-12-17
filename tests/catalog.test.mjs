import { test } from 'node:test'
import assert from 'node:assert/strict'
import { catalog, modules, auxiliary } from '../src/catalog.ts'
import { flowRoutes, layout, portsAt } from '../src/pipelineData.ts'
import { example, notesPlan, documentFor, issues, readDocument } from '../src/importSchema.ts'

test('seven run counts and three auxiliary quantities', () => {
  assert.deepEqual(
    modules.map((m) => m[1]),
    [1, 10, 2, 1, 1, 89, 9],
  )
  assert.deepEqual(
    auxiliary.map((m) => m[1]),
    [12, 1, 15],
  )
})
for (let i = 0; i < 7; i++) {
  const variants = [2, 3, 5].includes(i) ? [false, true] : [false]
  for (const backup of variants)
    for (const normal of i === 3 ? [false, true] : [false]) {
      const data = catalog(i, backup, normal)
      test([data.title, backup ? 'backup' : 'preferred', normal ? 'normal' : ''].join(' '), () => {
        const byId = Object.fromEntries(data.parts.map((p) => [p.id, p]))
        assert.equal(data.runs, modules[i][1])
        assert.ok(data.steps.length)
        for (const step of data.steps) for (const id of step.targets) assert.ok(byId[id])
        for (const t of [0, 0.5, 1]) {
          const at = layout(data, t)
          assert.equal(Object.keys(at).length, data.parts.length)
          for (const { from, to } of data.links) {
            const a = byId[from[0]].ports[from[1]],
              b = byId[to[0]].ports[to[1]]
            const start = portsAt(from, at, byId),
              end = portsAt(to, at, byId)
            a.axis.forEach((n, j) => {
              assert.equal(n + b.axis[j], 0)
              assert.ok(Math.abs(end[j] - start[j] - n * 1.65 * t) < 1e-10)
            })
          }
        }
        if (i === 2 || i === 3) {
          assert.equal(data.note, 'Fitment to verify')
          assert.equal(
            data.parts.some((p) => p.mesh === 'bush'),
            backup && !normal,
          )
          if (normal)
            assert.equal(
              data.parts.filter(
                (p) => p.mesh === 'fta' && p.size === (backup ? '¾″ × 20 mm' : '½″ × 20 mm'),
              ).length,
              2,
            )
        }
        const gates = Object.fromEntries(
          data.parts.flatMap((p) =>
            Object.values(p.ports)
              .filter((q) => q.valve)
              .map((q) => [q.valve, true]),
          ),
        )
        assert.equal(flowRoutes(data, gates).size, data.links.length)
      })
    }
}
test('only the LDPE branch stops when the offtake valve closes', () => {
  const data = catalog(5)
  assert.deepEqual([...flowRoutes(data, { 'gate-take': false })].map((l) => l.to[0]).sort(), [
    'junction',
    'through',
  ])
  assert.equal(flowRoutes(catalog(5, true), {}).size, 4)
})
test('notes require the missing valve size, support branch assignment and round trip', () => {
  const plan = notesPlan(example)
  assert.equal(plan.rows[1].mesh, 'tee')
  assert.equal(plan.rows[2].size, '')
  assert.ok(issues(plan).errors.length)
  plan.rows[2].size = '25 mm'
  plan.rows[2].via = 'branch'
  const doc = documentFor(plan)
  assert.deepEqual(doc.assembly.parts[1].dimensions, [
    { value: 32, unit: 'mm' },
    { value: 25, unit: 'mm' },
  ])
  assert.deepEqual(documentFor(readDocument(JSON.parse(JSON.stringify(doc)))), doc)
})
test('invalid document versions, dimensions, shapes and graphs fail validation', () => {
  for (const mutate of [
    (d) => (d.version = 2),
    (a) => (a.assembly.parts[0].mesh = 'foreign'),
    (a) => (a.assembly.parts[0].ports.out.axis = [0, 0, -1]),
    (a) => (a.assembly.parts[1].dimensions[0].unit = 'ft'),
    (a) => (a.assembly.links[0].from[1] = 'other'),
    (a) => (a.assembly.links[0].from[0] = 'p3'),
    (a) => (a.assembly.parts[1].id = 'p1'),
    (a) => (a.assembly.links[1].from = ['p1', 'out']),
    (a) => (a.assembly.runs = 0),
  ]) {
    const doc = documentFor(notesPlan('20 mm pipe → 20 mm ball valve → 20 mm pipe'))
    mutate(doc)
    assert.throws(() => readDocument(doc))
  }
})
