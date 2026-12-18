import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview, createServer } from 'vite'
import { notesPlan, documentFor } from '../src/importSchema.ts'
import jpeg from 'jpeg-js'

const server = await preview({ base: '/Pipes/', preview: { port: 0, host: '127.0.0.1' } })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
let dev
try {
  const page = await browser.newPage({ viewport: { width: 1260, height: 810 } })
  page.setDefaultTimeout(30000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('main canvas').waitFor()
  await click('Upload Piping Diagram')
  await click('Text notes')
  await click('Use example')
  await click('Parse notes')
  await page.getByLabel('Part 3 size').fill('25 mm')
  await page.getByLabel('Part 3 connection').selectOption('p2:branch')
  await click('Move part 3 up')
  assert.equal(await page.getByLabel('Part 2 connection').inputValue(), 'p2:branch')
  await click('Move part 2 down')
  await page.getByRole('checkbox').check()
  await click('Generate assembly')
  await page.locator('main canvas').waitFor()
  await page.locator('.part').nth(2).click()
  assert.equal(await page.locator('main .card h3').innerText(), 'Ball valve')
  await click('Close card')
  await click('Explode')
  await page.locator('.joint').first().waitFor()
  assert.equal(await page.locator('.joint').count(), 3)
  await click('Add to system')
  await click('Purchase estimate')
  assert.equal(await page.locator('.project-row').count(), 4)
  await click('Close system')
  await page.reload()
  await page.getByRole('heading', { name: 'Custom pipeline' }).waitFor()
  await click('System View')
  await page.locator('.installed-detail').filter({ hasText: 'Custom pipeline' }).waitFor()
  await click('Close system')
  console.log('3D custom inspector, labels, explode and saved installation passed')

  // Exercise the actual opt-in action with a local, intercepted endpoint.
  dev = await createServer({
    server: { host: '127.0.0.1', port: 0 },
    define: { 'import.meta.env.VITE_PIPING_ENDPOINT': JSON.stringify('/api/parse') },
  })
  await dev.listen()
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (k, ...args) {
      return k === 'webgl2' ? null : get.call(this, k, ...args)
    }
  })
  const requests = []
  const doc = documentFor(notesPlan('20 mm pipe → 20 mm elbow'))
  let release
  const delayed = new Promise((resolve) => {
    release = resolve
  })
  await page.route('**/api/parse', async (route) => {
    requests.push(route.request().postDataJSON())
    if (requests.length === 1) return route.fulfill({ status: 422 })
    if (requests.length === 2) await delayed
    await route.fulfill({ json: doc })
  })
  await page.goto(dev.resolvedUrls.local[0])
  await click('Upload Piping Diagram')
  await click('Text notes')
  await click('Use example')
  await click('Parse notes')
  await page.getByLabel('Assembly title').fill('Preserved')
  await click('Back to inputs')
  await click('Send for live parsing')
  await page.getByRole('alert').filter({ hasText: '422' }).waitFor()
  await click('Resume draft · Preserved')
  assert.equal(await page.getByLabel('Assembly title').inputValue(), 'Preserved')
  await click('Back to inputs')
  await click('Diagram')
  const file = {
    name: 'sketch.jpg',
    mimeType: 'image/jpeg',
    buffer: jpeg.encode({ width: 1, height: 1, data: Buffer.from([0, 0, 0, 255]) }).data,
  }
  const input = page.getByLabel('Diagram file')
  await input.setInputFiles(file)
  await page.locator('.upload-box img').waitFor()
  const sent = page.waitForRequest('**/api/parse')
  await click('Send for live parsing')
  await sent
  await click('Clear file')
  release()
  await page.locator('.upload-box img').waitFor({ state: 'detached' })
  await input.setInputFiles({ ...file, buffer: Buffer.from('wrong contents') })
  await page.getByRole('alert').filter({ hasText: 'Could not preview' }).waitFor()
  await input.setInputFiles(file)
  await page.locator('.upload-box img').waitFor()
  await click('Trace manually')
  await page.locator('img[alt="Selected page"]').waitFor()
  await page.getByLabel('Part 1 size').fill('20 mm')
  await page.getByLabel('Part 2 shape').selectOption('elbow')
  await page.getByLabel('Part 2 size').fill('20 mm')
  await click('Back to inputs')
  await click('Send for live parsing')
  await page.getByText('Live result · Verify every part').waitFor()
  assert.deepEqual(Object.keys(requests[0]), ['notes'])
  assert.deepEqual(Object.keys(requests[1]).sort(), ['image', 'page'])
  assert.equal(requests.length, 3)
  assert.deepEqual(errors, [])
  console.log(
    'Manual tracing, draft recovery, invalid file, stale response and live client fixture passed',
  )
} finally {
  await browser.close()
  await server.close()
  await dev?.close()
}
