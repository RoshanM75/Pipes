import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { projectKey } from '../src/system.ts'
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
  await click('Toggle sidebar')
  const planner = page.getByRole('navigation', { name: 'Irrigation planner' })
  for (const width of [1280, 721, 390, 320]) {
    await page.setViewportSize({ width, height: 810 })
    await page.locator('aside').waitFor({ state: 'detached' })
    await planner.getByRole('button', { name: 'System View', exact: true }).click()
    await page.getByRole('dialog', { name: 'System View' }).waitFor()
    await click('Hydraulics')
    await page.getByText('Compare operating scenarios').waitFor()
    await click('Close system')
    await planner.getByRole('button', { name: 'Import', exact: true }).click()
    await page.getByRole('dialog', { name: 'Upload Piping Diagram' }).waitFor()
    if (width === 1280) await page.keyboard.press('Escape')
    else await click('Close importer')
    await page.getByRole('dialog', { name: 'Upload Piping Diagram' }).waitFor({ state: 'hidden' })
    assert.ok(await button('Import').evaluate((el) => el === document.activeElement))
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), projectKey), null)
  }
  await click('System View')
  await click('Add Four-way manifold')
  assert.equal(await page.locator('.route-strip button').count(), 1)
  await click('Remove instance')
  await click('Close system')
  await page.setViewportSize({ width: 1280, height: 810 })
  await page.locator('aside').waitFor()
  console.log('Header shortcuts, read-only project preview and first module installation passed')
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
      await page.getByLabel('Plan', { exact: true }).selectOption('b')
      await page.locator('.part').filter({ hasText: 'Reducing bush' }).waitFor()
      if (i === 3) {
        await page.getByLabel('Filter port').selectOption('normal')
        const adapters = page.locator('.part').filter({ hasText: 'Poly FTA' })
        assert.equal(await adapters.count(), 2)
        assert.match(await adapters.first().innerText(), /¾″/)
        await page.getByLabel('Plan', { exact: true }).selectOption('a')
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
  await choose(2)
  await page.locator('.part').last().click()
  await page.getByLabel('Plan', { exact: true }).selectOption('b')
  assert.match(await page.locator('main .card h3').innerText(), /HDPE/)
  await click('Close card')
  await page.locator('.part').filter({ hasText: 'Reducing bush' }).click()
  await page.getByLabel('Plan', { exact: true }).selectOption('a')
  assert.equal(await page.locator('main .card').count(), 0)
  await click('Add to system')
  await click('Purchase estimate')
  assert.equal(await page.locator('.project-row').count(), 2)
  const fill = async (label, v) => page.getByLabel(label, { exact: true }).first().fill(v)
  await fill('Unit price', '4')
  await fill('Length (m)', '20')
  await fill('Price / m', '3')
  assert.match(await page.locator('.system-summary').innerText(), /64.00/)
  await click('Hydraulics')
  for (const [label, value] of [
    ['Flow (L/min)', '12'],
    ['Head (m)', '15'],
    ['Rise (m)', '2'],
    ['Loss K', '0.4'],
    ['Darcy f', '0.02'],
  ])
    await fill(label, value)
  for (const field of await page.getByLabel('Inside Ø (mm)').all()) await field.fill('16')
  await page.locator('.scenario-result').waitFor()
  await click('Close system')
  await page.getByLabel('Plan', { exact: true }).selectOption('b')
  await click('System View')
  assert.equal(await page.getByLabel('Installed variant').inputValue(), 'a')
  await page.getByLabel('Installed variant').selectOption('b')
  await click('Apply variant')
  await click('Purchase estimate')
  assert.equal(await page.locator('.project-row').count(), 3)
  assert.match(await page.locator('.system-summary').innerText(), /60.00/)
  await click('Hydraulics')
  assert.equal(await page.locator('.scenario-result').count(), 0)
  await page.reload()
  await click('System View')
  assert.equal(await page.getByLabel('Installed variant').inputValue(), 'b')
  await click('Purchase estimate')
  assert.equal(await page.getByLabel('Length (m)').inputValue(), '20')
  await click('Close system')
  console.log(
    'Preview isolation, variant replacement, purchase, head loss and project persistence passed',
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
    await page
      .locator('dialog[open] .import-body')
      .evaluate((node) => node.scrollWidth <= node.clientWidth),
  )
  await page.getByLabel('Assembly title').fill('Copy')
  await check.check()
  await click('Generate assembly')
  await page.getByRole('heading', { name: 'Copy', exact: true }).waitFor()
  await click('Valves')
  await page.locator('.module').click()
  assert.equal(await page.locator('.module-list button').count(), 9)
  await page.setViewportSize({ width: 1280, height: 800 })
  await click('Upload Piping Diagram')
  await input.setInputFiles({ name: 'example.png', mimeType: 'image/png', buffer: image })
  await page.locator('.upload-box img').waitFor()
  await click('Review demo sample')
  await check.check()
  await click('Generate assembly')
  await page.getByRole('heading', { name: 'Sample · Water source to tank', exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Required sizes, branch review, editing, persistence, mobile JSON validation and re-import passed',
  )
} finally {
  await browser.close()
  await server.close()
}
