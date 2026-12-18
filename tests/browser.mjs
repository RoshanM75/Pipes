import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { layout, pipeline } from '../src/pipelineData.ts'

const server = await preview({ base: '/Pipes/', preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1152, height: 760 } })
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  // Read the actual scene in the test browser, without shipping a test API.
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
      if (!scene.isScene) return
      scene.onAfterRender = (_renderer, _scene, camera) => {
        if (
          scene.getObjectByName('manifold') &&
          camera.isOrthographicCamera &&
          !scene.overrideMaterial
        ) {
          window.model = scene
          window.cam = camera
        }
      }
    })
    window.object = (name) => window.model?.getObjectByName(name)
  })
  const url = server.resolvedUrls.local[0]
  assert.equal(new URL(url).pathname, '/Pipes/')
  page.on('response', (res) => {
    if (!res.url().startsWith(url) || res.status() >= 400) {
      errors.push(res.status() + ' ' + res.url())
    }
  })
  await page.goto(url)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const waitFor = async (fn, arg) => page.waitForFunction(fn, arg, { timeout: 45000 })
  const point = async (name) =>
    page.evaluate((name) => {
      const { left, top, width, height } = document.querySelector('canvas').getBoundingClientRect()
      const target = window.object(name)
      const pos = target.getWorldPosition(target.position.clone()).project(window.cam)
      return [left + ((pos.x + 1) * width) / 2, top + ((1 - pos.y) * height) / 2]
    }, name)
  const verifyLayout = async (fraction) =>
    waitFor(
      (positions) =>
        Object.entries(positions).every(([name, coords]) =>
          window
            .object(name)
            ?.position.toArray()
            .every((v, i) => Math.abs(v - coords[i]) < 0.002),
        ),
      layout(pipeline, fraction),
    )
  await verifyLayout(0)
  const camera = await page.evaluate(() => [window.cam.zoom, ...window.cam.position])
  const resetCamera = async () =>
    waitFor(
      ([zoom, ...xyz]) =>
        Math.abs(window.cam.zoom - zoom) < 0.04 &&
        xyz.every((v, i) => Math.abs(window.cam.position.toArray()[i] - v) < 0.02),
      camera,
    )
  await page.mouse.move(390, 320)
  await page.mouse.down()
  await page.mouse.move(510, 410, { steps: 4 })
  await page.mouse.up()
  await waitFor((x) => Math.abs(window.cam.position.x - x) > 1, camera[1])
  await page.mouse.wheel(0, -150)
  await waitFor((zoom) => window.cam.zoom > zoom, camera[0])
  await click('Reset view')
  await resetCamera()
  console.log('Orbit, zoom and reset passed')

  await click('Water flow')
  await waitFor(() => window.object('flow-pipe-4') !== undefined)
  for (let n = 1; n <= 4; n++) {
    const name = 'Handle valve-' + n
    const status = page.getByRole('switch', { name: 'Outlet ' + n })
    await page.mouse.click(...(await point(name)))
    await waitFor(
      (n) => Math.abs(window.object('Handle valve-' + n).rotation.y - Math.PI / 2) < 0.002,
      n,
    )
    assert.equal(await status.getAttribute('aria-checked'), 'false')
    const live = await page.evaluate(() =>
      ['mta', 'manifold', 'pipe-1', 'pipe-2', 'pipe-3', 'pipe-4'].map(
        (id) => !!window.object('flow-' + id),
      ),
    )
    assert.deepEqual(live, [true, true, 1 !== n, 2 !== n, 3 !== n, 4 !== n])
    await status.press('Space')
    await waitFor(
      (n) =>
        window.object('Handle valve-' + n).rotation.y < 0.002 && !!window.object('flow-pipe-' + n),
      n,
    )
    const z = await page.evaluate((n) => window.object('flow-pipe-' + n).children[0].position.z, n)
    await waitFor(([n, z]) => window.object('flow-pipe-' + n).children[0].position.z !== z, [n, z])
    console.log('Outlet', n, 'quarter turn, isolation, keyboard reopen and motion passed')
  }
  await click('Water flow')
  await click('Explode')
  await verifyLayout(1)
  assert.equal(await page.locator('.joint').count(), 4)
  const slider = page.getByRole('slider')
  await slider.press('Home')
  await verifyLayout(0)
  await slider.press('End')
  await verifyLayout(1)
  await slider.focus()
  for (let i = 0; i < 5; i++) await slider.press('PageDown')
  assert.equal(await slider.inputValue(), '50')
  await verifyLayout(0.5)
  await click('Reset view')
  await verifyLayout(0.5)
  console.log('Aligned at 0%, 50%, 100% and reset preserved separation')

  await page.locator('.part').nth(2).click()
  await click('Breakdown')
  await waitFor(() => window.object('Handle valve-1').position.y > 3.3)
  assert.equal(await page.locator('.pieces button').count(), 7)
  await page.locator('.pieces button').nth(4).click()
  await click('Reassemble valve')
  await waitFor(() => window.object('Handle valve-1').position.y < 0.662)
  await click('Close card')
  assert.equal(await slider.inputValue(), '50')
  await verifyLayout(0.5)
  await click('Assemble')
  await verifyLayout(0)
  await resetCamera()
  console.log('Breakdown and reassembly independent of slider passed')

  for (let n = 1; n <= 4; n++) {
    await page.mouse.click(...(await point('fta-' + n)))
    await page
      .locator('.card h2')
      .filter({ hasText: 'Outlet ' + n })
      .waitFor()
    await click('Close card')
    await resetCamera()
  }
  for (const [index, step] of pipeline.steps.entries()) {
    await page.locator('.pin').nth(index).click()
    assert.equal(await page.locator('main .card h3').innerText(), step.title)
    await click('Close card')
  }
  console.log('Four fitting picks and three hotspots passed')

  // Give the guide its own clock. A slow software renderer can take longer
  // than one slide between input events, even when the test clicks immediately.
  await page.clock.install()
  await page.reload()
  await verifyLayout(0)
  await click('Guide')
  const playback = (name) => page.getByRole('button', { name, exact: true }).press('Enter')
  const title = page.locator('main .card h3')
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await playback('Play')
  await playback('Pause')
  await page.clock.fastForward(6600)
  assert.equal(await title.innerText(), 'Poly MTA')
  await playback('Play')
  await page.clock.fastForward(6600)
  await title.filter({ hasText: 'Manifold valve' }).waitFor()
  await playback('Pause')
  await page.clock.resume()
  assert.equal(await title.innerText(), 'Manifold valve')
  await click('Next step')
  assert.equal(await page.locator('main .card h3').innerText(), 'Poly FTA ×4')
  await click('Finish')
  console.log('Guide playback, pause and manual steps passed')

  await click('Dark slate')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('Guide')
  const dock = await page.locator('.dock').boundingBox()
  const card = await page.locator('main .card').boundingBox()
  assert.ok(card.y + card.height < dock.y && dock.x >= 0 && dock.x + dock.width <= 390)
  await click('Close card')
  await click('Valves')
  await page.getByRole('switch', { name: 'Outlet 2' }).click()
  await page.getByRole('button', { name: 'Close sidebar' }).click({ position: { x: 337, y: 240 } })
  assert.deepEqual(errors, [])
  console.log('Mobile controls, card and dock passed with no uncaught errors')

  // A browser that blocks WebGL should still get a working diagram.
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl2' ? null : getContext.call(this, kind, ...args)
    }
  })
  await page.reload()
  await page.getByText('2D diagram', { exact: true }).waitFor()
  await click('Water flow')
  assert.equal(await page.locator('.water').count(), 10)
  await click('Valves')
  await page.getByRole('switch', { name: 'Outlet 2' }).click()
  assert.equal(await page.locator('.water').count(), 8)
  assert.deepEqual(errors, [])
  console.log('Diagram works without WebGL and isolates a closed outlet')
} finally {
  await browser.close()
  await server.close()
}
