import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { projectKey } from '../src/system.ts'

const server = await preview({ base: '/Pipes/', preview: { port: 0, host: '127.0.0.1' } })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
const url = server.resolvedUrls.local[0]
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 895 } })
  const errors = []
  page.setDefaultTimeout(45000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400 || !r.url().startsWith(url)) errors.push(r.url())
  })
  // Exercise the same diagram fallback used on a field phone without WebGL.
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : get.call(this, type, ...args)
    }
  })
  await page.goto(url)
  const dialog = page.getByRole('dialog', { name: 'Plan Overview' })
  const click = (name, root = dialog) => root.getByRole('button', { name, exact: true }).click()
  const plan = () => click('Plan Overview', page)
  const choose = dialog.getByLabel('Inspect a connection')
  const store = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), projectKey)
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: '.local/plan-' + name + '.png', animations: 'disabled' })
  }
  await plan()
  await page.evaluate(() => document.fonts.ready)
  await shot('overview')
  assert.equal(await dialog.locator('[data-taps]').count(), 48)
  assert.match(await dialog.locator('.po-stats').innerText(), /≈297 m[\s\S]*≈736 m/)
  await click('A · Tanks')
  await dialog.locator('g[data-plan="T4"]').first().click()
  assert.equal(await choose.inputValue(), 'T4')
  for (const name of ['Tank link 6–7', 'Pump feed', 'Sediment cleaning', 'Tank overflow'])
    await dialog.getByRole('button', { name, exact: true }).waitFor()
  await shot('tanks')
  await click('Part Breakdown')
  await page.locator('.part-dialog .part-plan').waitFor()
  await page.keyboard.press('Escape')
  await dialog.waitFor()
  assert.equal(await choose.inputValue(), 'T4')
  await click('Tank overflow')
  await dialog.locator('.po-inset').click()
  assert.match(await dialog.locator('.po-key a').getAttribute('href'), /station.webp/)
  await click('← Return to plan')
  assert.equal(await choose.inputValue(), 'overflow-line')
  await click('B · Field')
  await dialog.locator('g[data-plan="B4"]').click()
  await dialog.getByRole('button', { name: /B4-03/ }).click()
  assert.equal(await choose.inputValue(), 'B4-03')
  assert.match(await dialog.locator('.po-tags').innerText(), /13 m/)
  await dialog.getByLabel('Drawing overlay').check()
  await dialog.locator('.po-svg image').waitFor()
  await shot('field')
  await click('Whole plan')
  assert.equal(await choose.inputValue(), 'B4-03')
  for (const name of [
    'Tank 1',
    'Tank 2',
    'Tank 3',
    'Tank 4',
    'Sand filter',
    'Water pump',
    'Manifold',
    'Field link · verify',
  ])
    await dialog.locator('.po-path').getByRole('button', { name, exact: true }).waitFor()
  await dialog.getByText('HDPE to LDPE connection', { exact: true }).click()
  await dialog.getByRole('button', { name: /Offtake valve/ }).click()
  await page.locator('.part-dialog').waitFor()
  await click('Close breakdown', page)
  await click('Field link · verify')
  assert.equal(await choose.inputValue(), 'handoff')
  await click('Zoom in')
  await click('Fit plan')
  await click('Drawings')
  for (const name of ['A · Tank connections', 'B · Site mapping', 'B · Pipe lengths']) {
    await click(name)
    const link = await dialog.locator('.po-key a').getAttribute('href')
    assert.equal(await dialog.locator('.po-svg image').getAttribute('href'), link)
    await page.evaluate(async (src) => {
      const img = new Image()
      img.src = src
      await img.decode()
    }, link)
  }
  await click('Whole plan')
  assert.equal(await store(), null)
  console.log(
    'Pilot rendering, linked tanks, field paths, sources, fallback parts and preview isolation passed',
  )
  await choose.selectOption('B4-03')
  await click('Create editable copy')
  const job = page.locator('.job')
  const selection = job.getByLabel('Feature or route')
  await selection.waitFor()
  assert.equal(await selection.inputValue(), 'B4-03')
  const stored = await store()
  assert.equal(stored.projects.length, 2)
  assert.equal(stored.projects[0].job.layouts[0].features.length, 0)
  assert.equal(stored.projects[1].items.length, 0)
  await shot('editor')
  await job.getByLabel('Nominal size').fill('16 mm')
  await job.getByLabel('Length override (m)').fill('12.6')
  await click('Accept length', job)
  await click('Close projects', job)
  await page.reload()
  await plan()
  await click('Active project')
  assert.match(await dialog.locator('.po-panel').innerText(), /12\.6 m/)
  await dialog.getByLabel('Map feature').selectOption('B4-03')
  await click('Open Site Layout')
  assert.equal(await selection.inputValue(), 'B4-03')
  await click('Close projects', job)
  await plan()
  await choose.selectOption('B4-03')
  assert.match(await dialog.locator('.po-tags').innerText(), /13 m/)
  await click('Close plan overview')
  console.log('Create, edit, restore and project selection passed')
  for (const width of [1280, 1024, 721, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    assert.ok(await page.locator('header').evaluate((h) => h.scrollWidth <= innerWidth + 1))
    await plan()
    await click('A · Tanks')
    await choose.selectOption('T4')
    if (width === 390) await shot('phone')
    assert.ok(
      await dialog.evaluate(
        (d) =>
          d.scrollWidth <= d.clientWidth + 1 &&
          d.querySelector('.po-body').scrollWidth <= d.clientWidth + 1,
      ),
    )
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'detached' })
  }
  assert.deepEqual(errors, [])
  console.log('Responsive header, mobile overview, keyboard return and Pages paths passed')
  await page.close()
  const scene = await browser.newPage({ viewport: { width: 1180, height: 800 } })
  scene.setDefaultTimeout(50000)
  scene.on('pageerror', (e) => errors.push(e.message))
  await scene.goto(url)
  await click('Plan Overview', scene)
  const plan3d = scene.getByRole('dialog', { name: 'Plan Overview' })
  await plan3d.getByLabel('Inspect a connection').selectOption('T4')
  await click('Part Breakdown', plan3d)
  const inspector = scene.locator('.part-dialog')
  await inspector.locator('.piece-leads line[x2][y2]').first().waitFor({ state: 'attached' })
  assert.equal(await inspector.locator('h3').first().textContent(), 'Tank connector')
  await click('Explode', inspector)
  await inspector.getByRole('button', { name: /Callout .*Wall gasket/ }).click()
  await scene.keyboard.press('Escape')
  await inspector.waitFor({ state: 'detached' })
  assert.equal(await plan3d.getByLabel('Inspect a connection').inputValue(), 'T4')
  assert.deepEqual(errors, [])
  console.log('3D tank connector, gasket selection and return to Tank 4 passed')
} finally {
  await browser.close()
  await server.close()
}
