import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
const server=await preview({base:'/Pipes/',preview:{port:0,host:'127.0.0.1'}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try{
const page=await browser.newPage({viewport:{width:1280,height:830}})
page.setDefaultTimeout(9000)
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
await page.addInitScript(()=>{
 const get=HTMLCanvasElement.prototype.getContext
 HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:get.call(this,k,...args)}
 if(!localStorage.getItem('pipes.projects.v1'))localStorage.setItem('pipes.projects.v1',JSON.stringify({version:1,active:'pre',projects:[{name:'Legacy',id:'pre',items:[],scenarios:[{flow:'12'},{}]}]}))
})
const click=name=>page.getByRole('button',{name,exact:true}).last().click()
const job=page.locator('dialog.job')
await page.goto(server.resolvedUrls.local[0])
await click('Projects')
await click('Open')
assert.equal(await job.getByLabel('Project name',{exact:true}).inputValue(),'Legacy')
await click('Projects')
await click('Use S2S example')
await job.getByLabel('Client or team').fill('Farm team')
await click('Calculations')
await job.getByText(/Case 5 · Only valve D/).click()
await job.getByText('52.8125',{exact:true}).waitFor()
await click('Reports')
const download=page.waitForEvent('download')
await click('Project backup')
const file=await download
assert.equal(file.suggestedFilename(),'pipes-project.json')
if(process.env.PROJECT_PDF)await page.pdf({path:process.env.PROJECT_PDF,preferCSSPageSize:true})
await page.reload()
await click('Projects')
await job.locator('.project-tile').filter({hasText:'S2S'}).getByText('Duplicate').click()
assert.equal(await job.getByLabel('Client or team').inputValue(),'Farm team')
await job.getByLabel('Client or team').fill('Separate')
await click('Projects')
await job.locator('.project-tile').filter({hasText:'Legacy'}).getByText('Open').click()
assert.equal(await job.getByLabel('Client or team').inputValue(),'')
await click('Projects')
await job.locator('.project-tile').filter({hasText:'S2S'}).first().getByText('Open').click()
assert.equal(await job.getByLabel('Client or team').inputValue(),'Farm team')
assert.deepEqual(errors,[])
console.log('Legacy migration, project isolation, reference totals, backup download and duplicate passed')
}finally{await browser.close();await server.close()}
