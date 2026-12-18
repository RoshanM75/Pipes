import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import jpeg from 'jpeg-js'
import { parserServer, providerRequest } from '../server/parser.mjs'
import { identify, readDocument, documentFor, notesPlan, issues } from '../src/importSchema.ts'
import { install, resolve, estimate, route, applyVariant } from '../src/system.ts'
import { layout, portsAt } from '../src/pipelineData.ts'

const origin = 'http://localhost:5173'
const fixture = {
  title: 'Irrigation line',
  sourceRuns: 3,
  questions: ['Which valve size?'],
  parts: [
    {
      id: 'p1',
      mesh: 'pipe',
      size: '25 mm',
      rawSize: '25mm',
      name: 'Supply',
      fitmentUnconfirmed: false,
    },
    { id: 'p2', mesh: 'valve', size: '', rawSize: '?', name: 'Valve', fitmentUnconfirmed: true },
  ],
  links: [{ fromPart: 'p1', fromPort: 'out', toPart: 'p2', toPort: 'in' }],
}
test('parser verifies input pixels and graph before returning the versioned draft', async (t) => {
  let calls = 0,
    source
  let data = structuredClone(fixture)
  const server = parserServer({
    origin,
    provider: async (content) => {
      calls++
      source = content
      return data
    },
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port + '/api/parse'
  const post = (body, from = origin) =>
    fetch(url, {
      method: 'POST',
      headers: { origin: from, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  const image =
    'data:image/jpeg;base64,' +
    jpeg
      .encode({ width: 1, height: 1, data: Buffer.from([10, 25, 51, 255]) })
      .data.toString('base64')
  assert.equal((await post({ notes: 'text' }, 'http://other.invalid')).status, 403)
  for (const bad of [
    { image, page: 0 },
    { image: 'data:image/jpeg;base64,AAAA', page: 1 },
    { image, page: 1, notes: 'Also' },
    { notes: ' '.repeat(6000) },
    { notes: '' },
  ]) {
    assert.equal((await post(bad)).status, 400)
  }
  assert.equal((await post({ notes: 'x'.repeat(8 * 1024 * 1024) })).status, 413)
  assert.equal(calls, 0)
  const first = await post({ image, page: 2 })
  assert.equal(first.status, 200)
  assert.equal(source.length, 1)
  assert.equal(source[0].type, 'input_image')
  assert.ok(providerRequest(source, 'fixture').text.format.strict)
  const plan = readDocument(await first.json(), true)
  assert.equal(plan.sourceRuns, 3)
  assert.equal(plan.rows[1].rawSize, '?')
  assert.equal(plan.questions[0], fixture.questions[0])
  assert.ok(issues(plan).errors.length)
  assert.equal((await post({ notes: '20 mm pipe → valve' })).status, 200)
  assert.equal(source[0].type, 'input_text')
  for (const change of [
    (d) => (d.parts[1].price = 2),
    (d) => (d.parts[1].mesh = 'foreign'),
    (d) => (d.parts[1].id = 'p1'),
    (d) => (d.links[0].fromPort = 'branch'),
    (d) => (d.parts[0].size = '-1 mm'),
    (d) => (d.sourceRuns = 0),
  ]) {
    data = structuredClone(fixture)
    change(data)
    assert.equal((await post({ notes: 'text' })).status, 422)
  }
})
test('custom module identifiers, reviewed order and questions survive export and copy safely', () => {
  const plan = notesPlan('Runs: 12; 25 mm pipe → 25 mm ball valve → 25 mm pipe')
  plan.rows.reverse()
  plan.questions = ['Verify fit']
  const saved = identify(plan, [])
  const reopened = readDocument(JSON.parse(JSON.stringify(documentFor(saved))))
  assert.equal(saved.moduleId, reopened.moduleId)
  assert.deepEqual(
    reopened.rows.map((r) => r.id),
    ['p3', 'p2', 'p1'],
  )
  assert.equal(reopened.runs, 12)
  assert.deepEqual(reopened.questions, plan.questions)
  const copy = identify(reopened, [saved])
  assert.notEqual(copy.moduleId, saved.moduleId)
  assert.equal(identify(reopened, [saved], 0).moduleId, saved.moduleId)
  const item = install({ index: 7, backup: false, normal: false }, {}, saved)
  saved.rows[0].name = 'Later change'
  assert.notEqual(resolve(item).parts[0].name, saved.rows[0].name)
  assert.equal(estimate([item]).missing, 3)
  assert.equal(applyVariant(item, true, true), item)
})
test('legacy assemblies load and invalid IDs, cycles, duplicate ports and questions are rejected', () => {
  const plan = notesPlan('20 mm pipe → 20 mm tee → 20 mm valve → 20 mm pipe')
  const legacy = JSON.parse(JSON.stringify(documentFor(plan)))
  legacy.assembly.parts.forEach((p) => delete p.rawSize)
  assert.equal(readDocument(legacy).rows[1].mesh, 'tee')
  for (const change of [
    (d) => (d.assembly.questions = ['x'.repeat(400)]),
    (d) => (d.assembly.moduleId = 1),
    (d) => (d.assembly.links[1].from[0] = 'p4'),
    (d) => (d.assembly.links[2].from = ['p2', 'out']),
    (d) => (d.assembly.parts[0].id = 'constructor'),
  ]) {
    const bad = structuredClone(legacy)
    change(bad)
    assert.throws(() => readDocument(bad))
  }
})
test('rotated imported manifold has distinct active ports and a valid branch path', () => {
  const plan = notesPlan('20 mm pipe → 20 mm elbow → ¾″ manifold → ¾″ × 20 mm FTA → 20 mm pipe')
  plan.rows.push({ ...plan.rows[4], id: 'other', parent: 'p3', via: 'branch-3' })
  const item = install({ index: 7, normal: false, backup: false }, {}, plan)
  const data = resolve(item)
  const byId = Object.fromEntries(data.parts.map((p) => [p.id, p]))
  const at = layout(data, 0)
  for (const link of data.links)
    assert.deepEqual(
      portsAt(link.from, at, byId).map((n) => n.toFixed(3)),
      portsAt(link.to, at, byId).map((n) => n.toFixed(3)),
    )
  item.terminal = 'p5'
  item.valves['outlet-p3-1'] = false
  assert.equal(route(item).blocked, true)
  item.terminal = 'other'
  assert.equal(route(item).blocked, false)
  assert.equal(Object.keys(item.valves).length, 4)
})
