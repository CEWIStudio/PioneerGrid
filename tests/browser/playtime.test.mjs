import {chromium} from 'playwright-core'
import {register,url} from './profile.test.mjs'
import assert from 'node:assert/strict'
assert.equal(url,'http://127.0.0.1:5181')
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:850}})
 page.setDefaultTimeout(10000)
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 const time=page.locator('.monitor .playtime')
 await register(page)
 if(process.env.LIVE_TEST){
  await click('Productiedashboard')
  await time.waitFor()
  await page.waitForTimeout(1500)
  const text=await time.locator('b').innerText()
  assert.match(text,/^\d{2,}:\d\d:\d\d$/)
  console.log('Live FRM',text)
  await page.route('**/api/dashboard',r=>r.fulfill({status:503,json:{}}))
  await page.reload()
  await click('Productiedashboard')
  await time.getByText('Laatste meting').waitFor()
  assert.equal(await time.locator('b').innerText(),text)
  console.log('Offline cache OK')
 }else{
  const data={session:'Test',at:Date.now(),grids:[],missing:[],products:[],types:[],playSeconds:360061,paused:true}
  await page.route('**/api/dashboard',r=>r.fulfill({json:data}))
  await click('Productiedashboard')
  await time.getByText('Gepauzeerd').waitFor()
  assert.equal(await time.locator('b').innerText(),'100:01:01')
  data.paused=false
  data.playSeconds=0
  await click('Nu vernieuwen')
  await time.getByText('00:00:00').waitFor()
  data.playSeconds=null
  await click('Nu vernieuwen')
  await time.waitFor({state:'hidden'})
  await click('Demo')
  await time.waitFor()
  console.log('Pause, 100 hours, zero, missing data and demo OK')
 }
}finally{await browser.close()}
