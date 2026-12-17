import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { documentFor, example, issues, notesPlan, readDocument } from '../src/importSchema.ts'
import { parsePipingDiagram } from '../src/parsePipingDiagram.ts'

test('positive metric and fractional sizes are required, with explicit units at review', () => {
  const plan = notesPlan('25 mm pipe → 3/4″ × 20 mm Poly FTA')
  assert.deepEqual(documentFor(plan).assembly.parts[1].dimensions, [
    { value: 0.75, unit: 'in' },
    { value: 20, unit: 'mm' },
  ])
  for (const size of [
    '25',
    '0 mm',
    '-1 inch',
    '20.1.9 mm',
    '1/0″',
    '20 cm',
    '1 mm something',
    '20 × mm',
    '2 mm × 1',
  ]) {
    plan.rows[1].size = size
    assert.ok(issues(plan).errors.length, size)
  }
  assert.throws(() => notesPlan('15 cm pipe → 20 mm tee'))
  assert.throws(() => notesPlan('20 mm pipe → mystery'))
})

test('the live client posts only the chosen input and checks responses before review', async (t) => {
  const requests = []
  const fixture = documentFor(notesPlan(example), true)
  let status = 200
  let response = fixture
  const server = createServer(async (req, res) => {
    let body = ''
    for await (const chunk of req) body += chunk
    requests.push([req.method, req.headers['content-type'], JSON.parse(body)])
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(response))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port + '/parse'
  const signal = new AbortController().signal
  const parse = (input) => parsePipingDiagram(input, signal, url)
  for (const input of [{ notes: example }, { image: 'data:image/jpeg;base64,AA==', page: 3 }]) {
    const plan = await parse(input)
    assert.equal(plan.rows[2].size, '')
    assert.ok(issues(plan).errors.length)
    assert.deepEqual(requests.at(-1), ['POST', 'application/json', input])
  }
  assert.throws(() => readDocument(fixture))
  response.assembly.links[0].from[1] = 'invalid'
  await assert.rejects(parse({ notes: example }), /Invalid parsing result/)
  status = 422
  await assert.rejects(parse({ notes: example }), /HTTP 422/)
  await assert.rejects(
    parsePipingDiagram({ notes: example }, signal, 'http://example.invalid'),
    /HTTPS/,
  )
})
