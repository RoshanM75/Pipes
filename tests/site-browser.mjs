import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
const server = await preview({ base: '/Pipes/', preview: { port: 0, host: '127.0.0.1' } })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1240, height: 860 } })
  page.setDefaultTimeout(50000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  const job = page.locator('.job')
  const viewer = page.locator('.part-dialog')
  const button = (base, name) => base.getByRole('button', { name, exact: true }).last()
  const click = (name, base = page) => button(base, name).click()
  // A canvas can be visible before Three has drawn a frame. Callout endpoints
  // are projected by the part scene on each render, including in field view.
  const waitForPart = async () => {
    await viewer.locator('canvas').waitFor()
    await viewer.locator('.piece-leads line[x2][y2]').first().waitFor({ state: 'attached' })
  }
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: '.local/' + name + '.png', timeout: 50000 })
  }
  await page.goto(server.resolvedUrls.local[0])
  await click('Projects')
  await click('Use S2S example')
  await click('Open Site Layout')
  await job.getByLabel('Layout alternative').selectOption({ index: 3 })
  await click('Set active layout')
  const list = job.getByLabel('Feature or route')
  await list.selectOption('P4-03')
  await job.getByLabel('Nominal size').fill('20 mm')
  await job.getByLabel('Length override (m)').fill('45')
  await click('Accept length')
  await click('Part Breakdown', job)
  await waitForPart()
  assert.equal(await button(viewer, 'Explode').count(), 0)
  await click('Cutaway', viewer)
  await click('Close breakdown', viewer)
  console.log('One-piece pipe and accepted main passed')
  for (const shape of ['Female elbow', 'Female tee']) {
    await job.getByLabel('Drawing tool').selectOption(shape)
    await job.locator('.site-map').click({ position: { x: 87, y: 115 } })
    const selected = await list.inputValue()
    await click('Part Breakdown', job)
    await waitForPart()
    await viewer.getByRole('slider').press('End')
    await viewer.getByRole('button', { name: /^Callout .*Female thread/ }).click()
    assert.equal(await button(viewer, 'Cutaway').getAttribute('aria-pressed'), 'true')
    assert.match(
      await viewer.locator('.part-options [aria-pressed=true]').innerText(),
      /Female thread/,
    )
    await shot(shape === 'Female elbow' ? 'elbow' : 'tee')
    await click('Reassemble', viewer)
    assert.equal(await viewer.getByRole('slider').inputValue(), '0')
    await click('Reset camera', viewer)
    await click('Close breakdown', viewer)
    assert.equal(await list.inputValue(), selected)
    console.log(shape, 'selection, callout, cutaway and return passed')
  }
  await list.selectOption('P4-03')
  await click('Open in System View')
  const system = page.locator('.system')
  await click('Hydraulics', system)
  for (const [label, value] of [
    ['Flow (L/min)', '10'],
    ['Head (m)', '15'],
    ['Rise (m)', '1'],
    ['Inside Ø (mm)', '16'],
    ['Darcy f', '0.02'],
  ])
    await system.getByLabel(label, { exact: true }).first().fill(value)
  await system.locator('.scenario-result').waitFor()
  await system.locator('.capture input[type=checkbox]').first().check()
  await click('Save Scenario A', system)
  await click('Close system', system)
  await click('Calculations', job)
  await job.getByLabel('Confirmed worksheet mapping', { exact: false }).selectOption('1')
  await job.getByText(/Historical Case 1/).waitFor()
  await click('Reports', job)
  await job.getByText(/Scenario A · Current/).waitFor()
  const file = page.waitForEvent('download')
  await click('Schedule CSV', job)
  assert.equal((await file).suggestedFilename(), 'schedule.csv')
  await click('Site Layout', job)
  await page.setViewportSize({ width: 390, height: 844 })
  await click('Field view', job)
  await shot('mobile-map')
  assert.ok(await job.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await click('Part Breakdown', job)
  await waitForPart()
  await viewer.getByRole('button', { name: /Callout .*Water passage/ }).press('Enter')
  assert.equal(await button(viewer, 'Cutaway').getAttribute('aria-pressed'), 'true')
  assert.match(await viewer.locator('.part-options [aria-pressed=true]').innerText(), /Water passage/)
  await shot('mobile-part')
  assert.ok(await viewer.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await page.keyboard.press('Escape')
  await viewer.waitFor({ state: 'detached' })
  assert.equal(await list.inputValue(), 'P4-03')
  assert.deepEqual(errors, [])
  console.log('Mapped hydraulics, comparison, schedule export, keyboard, mobile field view passed')
} finally {
  await browser.close()
  await server.close()
}
