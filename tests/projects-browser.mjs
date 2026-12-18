import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
const server = await preview({ base: '/Pipes/', preview: { port: 0, host: '127.0.0.1' } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 830 } })
  page.setDefaultTimeout(18000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (k, ...args) {
      return k === 'webgl2' ? null : get.call(this, k, ...args)
    }
    if (!localStorage.getItem('pipes.projects.v1'))
      localStorage.setItem(
        'pipes.projects.v1',
        JSON.stringify({
          version: 1,
          active: 'pre',
          projects: [{ name: 'Legacy', id: 'pre', items: [], scenarios: [{ flow: '12' }, {}] }],
        }),
      )
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).last().click()
  const job = page.locator('dialog.job')
  await page.goto(server.resolvedUrls.local[0])
  await click('Projects')
  await click('Open')
  assert.equal(await job.getByLabel('Project name', { exact: true }).inputValue(), 'Legacy')
  await click('Projects')
  await click('Use S2S example')
  await job.getByLabel('Client or team').fill('Farm team')
  await click('Open Site Layout')
  const select = job.getByLabel('Layout alternative')
  for (let i = 1; i < 4; i++) {
    await select.selectOption({ index: i })
    await click('Set active layout')
  }
  const list = job.getByLabel('Feature or route')
  assert.match(await list.innerText(), /Proposed tank connection/)
  assert.match(await list.innerText(), /Red-black main/)
  if (process.env.SHOTS) await page.screenshot({ path: '.local/site.png' })
  await list.selectOption('P4-03')
  await job.getByLabel('Nominal size').fill('20 mm')
  await job.getByLabel('Length override (m)').fill('45')
  await click('Accept length')
  await job.getByText(/45 m accepted/).waitFor()
  await click('Open in System View')
  await click('Purchase estimate')
  assert.equal(await page.getByLabel('Length (m)', { exact: true }).inputValue(), '45')
  await click('Close system')
  await click('Calculations')
  await job.getByText(/Case 5 · Only valve D/).click()
  await job.getByText('52.8125', { exact: true }).waitFor()
  await click('Reports')
  await job.getByText('Print / Export Project Pack').waitFor()
  console.log('Loaded split route and report')
  const download = page.waitForEvent('download')
  await click('Project backup')
  const file = await download
  assert.equal(file.suggestedFilename(), 'pipes-project.json')
  if (process.env.PROJECT_PDF)
    await page.pdf({ path: process.env.PROJECT_PDF, preferCSSPageSize: true })
  await page.reload()
  await click('Projects')
  await job.locator('.project-tile').filter({ hasText: 'S2S' }).getByText('Duplicate').click()
  assert.equal(await job.getByLabel('Client or team').inputValue(), 'Farm team')
  await job.getByLabel('Client or team').fill('Separate')
  await click('Projects')
  await job.locator('.project-tile').filter({ hasText: 'Legacy' }).getByText('Open').click()
  assert.equal(await job.getByLabel('Client or team').inputValue(), '')
  await click('Projects')
  await job.locator('.project-tile').filter({ hasText: 'S2S' }).first().getByText('Open').click()
  assert.equal(await job.getByLabel('Client or team').inputValue(), 'Farm team')
  await click('Projects')
  const legacy = job.locator('.project-tile').filter({ hasText: 'Legacy' })
  await legacy.getByText('Archive', { exact: true }).click()
  await click('Close projects')
  await click('Add to system')
  await click('Close system')
  await click('Projects')
  await legacy.getByText('Unarchive').waitFor()
  await click('Blank project')
  const drawing = await browser.newPage()
  await drawing.setContent('<p style="break-after:page">Original</p><p>Chosen page</p>')
  const pdf = { name: 'field.pdf', mimeType: 'application/pdf', buffer: await drawing.pdf() }
  await drawing.close()
  await job.getByLabel('Attach PDF or image').setInputFiles(pdf)
  await job.getByText('field.pdf', { exact: true }).waitFor()
  await click('Open Site Layout')
  await job.getByLabel('Background').selectOption({ index: 1 })
  await job.getByLabel('PDF page').fill('2')
  await job.locator('svg.site-map image').waitFor({ state: 'attached' })
  await job.getByText(/field.pdf p. 2/).waitFor()
  await click('Reports')
  const localFile = page.waitForEvent('download')
  await click('Project backup')
  const path = await (await localFile).path()
  await click('Projects')
  await job.getByLabel('Restore a v1 backup', { exact: false }).setInputFiles(path)
  await job.getByText(/Reattach · field.pdf/).waitFor()
  await job.getByLabel('Attach PDF or image').setInputFiles(pdf)
  await job.getByText('field.pdf', { exact: true }).waitFor()
  await click('Open Site Layout')
  await job.locator('svg.site-map image').waitFor({ state: 'attached' })
  assert.equal(await job.getByLabel('PDF page').inputValue(), '2')
  console.log(
    'Archive retention, local PDF page selection, backup, restore and reattachment passed',
  )
  assert.deepEqual(errors, [])
  console.log(
    'Legacy migration, project isolation, reference totals, backup download and duplicate passed',
  )
} finally {
  await browser.close()
  await server.close()
}
