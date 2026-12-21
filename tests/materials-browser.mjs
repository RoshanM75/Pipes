import { workbook } from '../src/excel.ts'
import { headers } from '../src/exchange.ts'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { projectKey } from '../src/system.ts'
import { active, newWork } from '../src/workspace.ts'
import { feature } from '../src/traces.ts'
import { accept } from '../src/routing.ts'

const server = await preview({ base: '/Pipes/', preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const context = await browser.newContext()
  const errors = []
  context.on('weberror', (e) => errors.push(e.error().message))
  let p = newWork('East terrace')
  const f = feature(
    'HDPE main',
    [
      [250, 100],
      [450, 350],
    ],
    'main',
    'Supply',
  )
  f.size = '20 mm'
  active(p).features = [f, feature('Female elbow', [[450, 350]], 'elbow', 'East elbow')]
  p = accept(p, f, '80', 'Surveyed')
  const book = { version: 1, active: p.id, projects: [p, newWork('West terrace')] }
  await context.addInitScript(
    ({ book, key }) => {
      if (!location.protocol.startsWith('http')) return
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : get.call(this, type, ...args)
      }
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(book))
    },
    { book, key: projectKey },
  )
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const url = server.resolvedUrls.local[0]
  await page.goto(url)
  const job = page.locator('dialog.job'),
    btn = (name, base = job) => base.getByRole('button', { name, exact: true }).first()
  const click = (name, base = job) => btn(name, base).click()
  const nav = (name) => click(name, job.locator('.job-tabs'))
  const input = (name) => job.getByLabel(name, { exact: true })
  const state = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), projectKey)
  const shot = async (name) => {
    if (process.env.SHOTS) await page.screenshot({ path: '.local/' + name + '.png' })
  }
  await click('Projects', page.locator('header > nav'))
  await nav('Materials Check')
  assert.ok(await btn('Approve estimate').isDisabled())
  await click('Save draft')
  await nav('Materials & Stock')
  await click('Add field count')
  await input('Stock label').fill('20 mm main')
  await input('Stock quantity').fill('20')
  await input('Mapping 20 mm main').selectOption('HDPE-20MM')
  await job.locator('td input[type=checkbox]').first().check()
  await input('Purchase unit HDPE-20MM').selectOption('roll')
  await input('Size (m) HDPE-20MM').fill('25')
  await input('Quote price HDPE-20MM').fill('12')
  await input('Quote date HDPE-20MM').fill('2026-12-01')
  await input('Supplier HDPE-20MM').fill('Field supply')
  await shot('materials')
  await nav('Materials Check')
  await job.getByText('Priced subtotal · SGD 36.00').waitFor()
  await click('Approve estimate')
  await shot('check')
  assert.equal((await state()).projects[0].job.approvals[0].subtotal, 36)
  await nav('Reports')
  await job.getByText('Priced subtotal · SGD 36.00', { exact: true }).last().waitFor()
  const exported = page.waitForEvent('download')
  await click('Export workbook')
  const download = await exported,
    path = await download.path()
  if (process.env.SHOTS) await download.saveAs('.local/review.xlsx')
  assert.equal(download.suggestedFilename(), 'Pipes-R2.xlsx')
  await nav('Materials & Stock')
  await click('Import spreadsheet')
  const file = input('CSV or XLSX')
  const upload = async (name, buffer) =>
    file.setInputFiles({
      name,
      mimeType: name.endsWith('csv')
        ? 'text/csv'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer,
    })
  await file.setInputFiles({
    name: 'export.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await (await import('node:fs/promises')).readFile(path),
  })
  await job.getByText('Duplicate · unchanged').waitFor()
  await input('Import into').selectOption('Quotes')
  const bytes = await (await import('node:fs/promises')).readFile(path)
  await upload('export.xlsx', bytes)
  await job.getByText('Duplicate · unchanged').waitFor()
  const row = ['HDPE-20MM', 'Store', 'roll', 25, 'roll', 'SGD', 'A', '2026-10-06', 13]
  const modified = (i, v) => row.map((x, k) => (k === i ? v : x))
  const data = [
    headers.Quotes,
    row,
    row,
    modified(0, 'XYZ'),
    modified(7, '2025-02-29'),
    modified(2, 'pack'),
    modified(8, '=1+2'),
    modified(0, 'HDPE-25MM'),
  ]
  const fixture = Buffer.from(workbook({ Quotes: data }))
  await upload('quotes.xlsx', fixture)
  await job
    .getByText(/Duplicate in file/)
    .first()
    .waitFor()
  await job
    .getByText(/Unknown SKU/)
    .first()
    .waitFor()
  await job
    .getByText(/Invalid date/)
    .first()
    .waitFor()
  await job.getByText('Incompatible unit', { exact: true }).first().waitFor()
  await shot('preview')
  await click('Cancel import')
  const current = async () => (await state()).projects[0].job
  assert.equal((await current()).quotes['HDPE-20MM'].price, '12')
  await click('Import spreadsheet')
  await upload('bad.csv', Buffer.from('this,is,junk'))
  await job.getByText(/Check headers/).waitFor()
  await upload(
    'quotes.csv',
    Buffer.from(
      data
        .slice(0, 2)
        .map((r) => r.join(','))
        .join('\n'),
    ),
  )
  await input('Import row 2').check()
  assert.ok(await btn('Apply selected rows').isDisabled())
  await input('Confirm import changes').check()
  await click('Apply selected rows')
  await job.getByText('Priced subtotal · SGD 39.00').waitFor()
  assert.equal((await current()).approvals[0].subtotal, 36)
  await upload('restore.xlsx', bytes)
  await input('Import row 3').check()
  await input('Confirm import changes').check()
  await click('Apply selected rows')
  await job.getByText('Priced subtotal · SGD 36.00').waitFor()
  console.log(
    'XLSX export and import, mixed workbook preview, CSV cancel, failed and confirmed imports passed',
  )
  await nav('Closeout')
  const post = async (type, quantity) => {
    await input('Movement').selectOption(type)
    await input('Quantity (m)').fill(quantity)
    if (type === 'Receipt') await input('Receipt total (SGD)').fill('36')
    if (type === 'Issue' || type === 'Return') await input('Against').selectOption({ index: 1 })
    await click('Post ' + type.toLowerCase())
    await job
      .locator('.move-form [role=status]')
      .filter({ hasText: type + ' posted' })
      .waitFor()
  }
  await post('Receipt', '75')
  await post('Reserve', '80')
  await post('Issue', '80')
  await post('Return', '1')
  await click('Save partial closeout')
  await click('Reopen closeout')
  assert.equal((await state()).projects[0].job.moves.length, 4)
  await shot('closeout')
  console.log(
    'Draft, estimate approval, consistent report, receipt, reservation, issue, return and closeout passed',
  )
  await nav('Site Layout')
  const selectElbow = async () => job.getByLabel('Feature or route').selectOption('elbow')
  await selectElbow()
  const imageFile = 'public/site/plan/station.webp'
  const picker = input('Image file')
  assert.equal(await input('Rear camera').getAttribute('capture'), 'environment')
  assert.equal(await picker.getAttribute('capture'), null)
  await picker.setInputFiles({
    name: 'bad.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg/>'),
  })
  await job.getByText(/Choose a JPEG/).waitFor()
  await picker.setInputFiles({
    name: 'bad.png',
    mimeType: 'image/png',
    buffer: Buffer.from('text'),
  })
  await job.getByText(/does not match its type/).waitFor()
  const addPhoto = async (caption) => {
    const chooser = page.waitForEvent('filechooser')
    await click('Choose image')
    await (await chooser).setFiles(imageFile)
    await input('Photo note').fill(caption)
    await click('Save photo')
    await job.locator('.evidence-item').getByText(caption, { exact: true }).waitFor()
  }
  await picker.setInputFiles(imageFile)
  await btn('Retake').waitFor()
  await click('Discard')
  assert.equal((await current()).files.length, 0)
  await addPhoto('Mapped elbow')
  await nav('Materials & Stock')
  await addPhoto('Stock evidence')
  await page.reload()
  await click('Projects', page.locator('header > nav'))
  await nav('Site Layout')
  await selectElbow()
  await job.getByText('Mapped elbow', { exact: true }).waitFor()
  await click('View photo')
  await job.locator('.evidence-item img').waitFor()
  await shot('evidence')
  await nav('Materials & Stock')
  await job.getByText('Stock evidence', { exact: true }).waitFor()
  await click('View photo')
  await job.locator('.evidence-item img').waitFor()
  const refs = (await current()).files
  assert.equal(refs[0].photo.target, 'elbow')
  assert.equal(refs[1].photo.target, (await current()).stock.rows[0].id)
  await nav('Site Layout')
  await selectElbow()
  await click('Remove feature')
  await nav('Overview')
  await job.getByText('Unlinked photo', { exact: true }).waitFor()
  page.once('dialog', (d) => d.accept())
  await job.locator('.evidence-item').first().locator('select').selectOption({ index: 1 })
  await job.getByText('Map · Supply', { exact: true }).waitFor()
  await nav('Closeout')
  console.log(
    'Invalid files, picker, discard, photos, reload, IndexedDB readback and orphan relinking passed',
  )
  const stale = await context.newPage()
  await stale.goto(url)
  await click('Projects', stale.locator('header > nav'))
  await click('Closeout', stale.locator('.job-tabs'))
  await post('Reserve', '1')
  await stale.locator('.job').getByLabel('Quantity (m)', { exact: true }).fill('2')
  await stale.locator('.job').getByLabel('Receipt total (SGD)').fill('4')
  await click('Post receipt', stale.locator('.job'))
  await stale
    .getByText(/balances reloaded/)
    .first()
    .waitFor({ timeout: 6000 })
  assert.equal((await state()).projects[0].job.moves.length, 5)
  await stale.close()
  assert.deepEqual(errors, [])
  console.log('Stale-tab stock update rejected and reloaded')
} finally {
  await browser.close()
  await server.close()
}
