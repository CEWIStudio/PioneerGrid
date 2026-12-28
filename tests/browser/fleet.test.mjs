import {chromium} from 'playwright-core'
import {register} from './profile.test.mjs'
import assert from 'node:assert/strict'
import {marker} from '../../server/fleet.mjs'
const v={ID:'Truck1',location:{x:0,y:0},Route:[{Name:'Waypoint',IsStation:false},{Name:'Magazijn'}],NextStopIndex:0}
assert.equal(marker(v,'truck').next,'Magazijn')
assert.equal(marker(v,'truck').cargo.missing,true)
assert.equal(marker({...v,Inventory:[]},'truck').cargo.missing,false)
assert.equal(marker({...v,ID:'Tractor1'},'truck'),undefined)
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1500,height:950}})
 page.setDefaultTimeout(8500)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 let x=-50000
 await page.route('**/api/fleet',r=>r.fulfill({json:{session:'Railtest',missing:[],vehicles:[
  marker({ID:'Train',location:{x:x+=6000,y:-80000},TrainStation:'Haven',Vehicles:[35,30].map(Amount=>({Inventory:[{Name:'Iron Ore',Amount}]}))},'train'),
  marker({...v,location:{x:140000,y:40000},Route:[{Name:'Depot'}],Inventory:[{Name:'Coal',Amount:78}]},'truck')
 ]}}))
 await register(page)
 await page.getByRole('button',{name:'Wereldkaart',exact:true}).click()
 await page.locator('.reveal button').last().click()
 const train=page.locator('.vehicle-pin.train'),truck=page.locator('.vehicle-pin.truck')
 await train.waitFor()
 const start=await train.boundingBox()
 await train.click()
 await page.locator('.destination').getByText('Haven').waitFor()
 await page.locator('.cargo').getByText('65').waitFor()
 await page.waitForFunction(x=>document.querySelector('.vehicle-pin.train')?.getBoundingClientRect().x>x+2,start.x)
 await page.screenshot({path:'test-profile/fleet.png'})
 await truck.click()
 await page.locator('.destination').getByText('Depot').waitFor()
 await page.locator('.cargo').getByText('78').waitFor()
 assert.equal(await page.locator('.cargo').count(),1)
 await page.getByLabel('Vrachtwagens',{exact:true}).click()
 assert.equal(await truck.count(),0)
 await page.getByLabel('Voertuig opzoeken').selectOption({index:1})
 await page.locator('.cargo').getByText('65').waitFor()
 await page.getByText('Fabriek plaatsen',{exact:true}).click()
 await page.locator('main.map.placing').click({position:{x:345,y:340}})
 const pin=page.locator('.pin')
 const before=await pin.boundingBox()
 await page.mouse.move(before.x+8,before.y+8)
 await page.mouse.down()
 await page.mouse.move(before.x+68,before.y+65,{steps:10})
 await page.mouse.up()
 const after=await pin.boundingBox()
 assert.ok(Math.abs(after.x-before.x-60)<1)
 await page.getByLabel('Live voertuigen',{exact:true}).click()
 assert.equal(await train.count(),0)
 await page.route('**/api/fleet',r=>r.fulfill({status:503,json:{error:'offline'}}))
 await page.getByLabel('Live voertuigen',{exact:true}).click()
 await page.getByText('FRM offline',{exact:true}).waitFor()
 assert.equal(await train.count(),0)
 await page.getByText('Editor',{exact:true}).click()
 assert.deepEqual(errors,[])
 console.log('Live movement, wagon aggregation, next stops, filtering, selection, offline and editor return OK')
}finally{await browser.close()}
