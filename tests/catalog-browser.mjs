import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { modules } from '../src/catalog.ts'

const server = await preview({ base: '/Pipes/', preview: { port: 0, host: '127.0.0.1' } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const context = await browser.newContext()
  const page = await context.newPage()
  const errors = []
  page.setDefaultTimeout(10000)
  const url = server.resolvedUrls.local[0]
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (res) => {
    if (!res.url().startsWith(url) || res.status() >= 400)
      errors.push(res.status() + ' ' + res.url())
  })
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl2' ? null : getContext.call(this, kind, ...args)
    }
  })
  await page.goto(url)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const choose = async (i) => {
    await page.locator('.module').click()
    await page.locator('.module-list button').nth(i).click()
    assert.equal(await page.locator('h1').innerText(), modules[i][0])
    assert.equal(await page.locator('.module .count').innerText(), '×' + modules[i][1])
  }
  await click('Auxiliary fittings')
  assert.equal(await page.locator('.aux-list>div').count(), 3)
  for (let i = 0; i < modules.length; i++) {
    await choose(i)
    await click('Guide')
    await page.locator('main .card h3').waitFor()
    await click('Close card')
    await page.locator('.part').first().click()
    assert.equal(await page.locator('main .card dd').last().innerText(), '×' + modules[i][1])
    await click('Close card')
    if (i === 2 || i === 3) {
      await page.getByLabel('Plan').selectOption('b')
      await page.locator('.part').filter({ hasText: 'Reducing bush' }).waitFor()
      if (i === 3) {
        await page.getByLabel('Filter port').selectOption('normal')
        const adapters = page.locator('.part').filter({ hasText: 'Poly FTA' })
        assert.equal(await adapters.count(), 2)
        assert.match(await adapters.first().innerText(), /¾″/)
        await page.getByLabel('Plan').selectOption('a')
        assert.match(await adapters.first().innerText(), /½″/)
      }
    }
    if (i === 5) {
      await click('Water flow')
      assert.equal(await page.locator('.water').count(), 4)
      await page.getByRole('switch').press('Space')
      assert.equal(await page.locator('.water').count(), 2)
      await page.getByLabel('Branch').selectOption('b')
      assert.equal(await page.getByRole('switch').count(), 0)
    }
  }
  console.log(
    'All seven modules, spec cards, guides, variants, auxiliary counts and tee flow passed',
  )
  const image = await page.screenshot()
  const sheet = await page.context().newPage()
  await sheet.setContent('<p style="break-after:page">First page</p><p>Second page</p>')
  const pdf = await sheet.pdf()
  await sheet.close()
  await click('Upload Piping Diagram')
  const input = page.getByLabel('Diagram file')
  await input.setInputFiles({
    name: 'wrong.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('invalid'),
  })
  await page.getByRole('alert').filter({ hasText: 'Supported inputs' }).waitFor()
  await input.setInputFiles({ name: 'image.png', mimeType: 'image/png', buffer: image })
  await page.locator('.upload-box img').waitFor()
  await input.setInputFiles({ name: 'two.pdf', mimeType: 'application/pdf', buffer: pdf })
  await page.locator('.page-number select').selectOption('2')
  await page.locator('img[alt*="page 2"]').waitFor()
  await click('Review demo sample')
  await page.getByText(/Not extracted from your file/).waitFor()
  await click('Back to inputs')
  console.log('Unsupported input, image preview, PDF page selection and labeled demo passed')
  await click('Text notes')
  await click('Use example')
  await click('Parse notes')
  const check = page.getByRole('checkbox')
  await check.check()
  assert.ok(await button('Generate assembly').isDisabled())
  await page.getByLabel('Part 3 size').fill('25 mm')
  assert.ok(!(await check.isChecked()))
  await page.getByLabel('Part 3 connection').selectOption('p2:branch')
  await click('Add part')
  await page.getByLabel('Part 5 shape').selectOption('elbow')
  await page.getByLabel('Part 5 name').fill('New elbow')
  await click('Remove part 5')
  await page.getByLabel('Assembly title').fill('Orchard')
  await check.check()
  await click('Generate assembly')
  await page.getByRole('heading', { name: 'Orchard', exact: true }).waitFor()
  const download = page.waitForEvent('download')
  await click('Export JSON')
  const file = await download
  assert.equal(file.suggestedFilename(), 'pipelineData.json')
  await page.reload()
  await page.getByRole('heading', { name: 'Orchard', exact: true }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await click('Valves')
  await click('Upload Piping Diagram')
  await click('JSON import')
  const json = page.getByLabel('Import JSON file')
  await json.setInputFiles({
    name: 'wrong.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":0}'),
  })
  await page.getByRole('alert').filter({ hasText: 'Unsupported' }).waitFor()
  await json.setInputFiles({
    name: file.suggestedFilename(),
    mimeType: 'application/json',
    buffer: await readFile(await file.path()),
  })
  await check.waitFor()
  assert.ok(
    await page.locator('.import-body').evaluate((node) => node.scrollWidth <= node.clientWidth),
  )
  await page.getByLabel('Assembly title').fill('Copy')
  await check.check()
  await click('Generate assembly')
  await page.getByRole('heading', { name: 'Copy', exact: true }).waitFor()
  await click('Valves')
  await page.locator('.module').click()
  assert.equal(await page.locator('.module-list button').count(), 9)
  assert.deepEqual(errors, [])
  console.log(
    'Required sizes, branch review, editing, persistence, mobile JSON validation and re-import passed',
  )
} finally {
  await browser.close()
  await server.close()
}
