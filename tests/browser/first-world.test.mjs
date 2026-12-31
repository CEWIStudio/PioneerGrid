import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { register, url } from './profile.test.mjs'

const browser=await chromium.launch({channel:'msedge',headless:true})
try {
 const page=await browser.newPage({viewport:{width:390,height:844}})
 page.setDefaultTimeout(15000)
 const profile=async()=>await page.getByRole('button',{name:'Mijn profiel',exact:true}).click()
 const read=async()=> (await (await page.request.get(url+'/api/profile',{headers:{'X-PioneerGrid':'1',Origin:url}})).json()).doc
 await register(page)
 await page.setViewportSize({width:1440,height:900})
 const original=await read()
 assert.deepEqual(original.worlds.map(w=>w.name),['Eerste wereld'])
 await profile()
 assert.equal(await page.locator('.remove-world').count(),0)
 await page.route('**/api/online',route=>route.fulfill({json:{identity:'demo-session',session:'FRM Test'}}))
 await page.route('**/api/journeys',route=>route.fulfill({json:{}}))
 await page.reload()
 await page.getByText('Online · FRM Test',{exact:true}).waitFor()
 await profile()
 const remove=page.getByRole('button',{name:'Wereld verwijderen · Eerste wereld'})
 await remove.waitFor()
 assert.equal(await page.locator('.remove-world').count(),1)
 page.once('dialog',dialog=>dialog.dismiss())
 await remove.click()
 assert.equal((await read()).worlds.length,2)
 page.once('dialog',dialog=>dialog.accept())
 const saved=page.waitForResponse(r=>r.url().endsWith('/api/profile')&&r.request().method()==='PUT')
 await remove.click()
 assert.equal((await saved).status(),200)
 await page.reload()
 await page.getByLabel('Projectnaam').waitFor()
 const result=await read()
 assert.deepEqual(result.worlds.map(w=>w.name),['FRM Test'])
 assert.equal(result.active,result.worlds[0].id)
 console.log('Mobile MFA, automatic world, simulated FRM detection, cancel, delete and reload OK')
} finally {await browser.close()}
