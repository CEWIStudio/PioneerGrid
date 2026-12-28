import {chromium} from 'playwright-core'
import {register,url} from './profile.test.mjs'
import {dashboard} from '../../server/monitor.mjs'
import {site} from '../../server/fleet.mjs'
import assert from 'node:assert/strict'
assert.equal(url,'http://127.0.0.1:5181')
const miners=[
 {IsPaused:true},
 {PowerInfo:{CircuitID:-1}},
 {production:[{Name:'Iron Ore',Amount:100,MaxAmount:100}]},
 {PowerInfo:{CircuitGroupID:7}},
 {IsProducing:true},
 {PowerInfo:{PowerConsumed:0}}
].map((m,i)=>({Name:'Miner Mk.'+(1+i%3),ID:'Miner'+i,Recipe:'Iron Ore',IsProducing:false,location:{x:20000+i*2500,y:30000,z:200},...m}))
const feed={getExtractor:miners,getPower:[{CircuitGroupID:7,FuseTriggered:true}],getFactory:[{Name:'Constructor',IsPaused:true}]}
const d=await dashboard(async path=>feed[path]??[],async()=>'Test')
assert.deepEqual(d.machines.slice(1).map(m=>m.reason),['Gepauzeerd','Geen stroomaansluiting','Uitvoerbuffer vol','Zekering uitgevallen','Actief','Oorzaak onbekend'])
const b=await chromium.launch({channel:'msedge',headless:true})
const p=await b.newPage({viewport:{width:1600,height:950}})
p.setDefaultTimeout(6500)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
const click=name=>p.getByRole('button',{name,exact:true}).click()
try{
 const mock=async(path,json)=>p.route('**/api/'+path,r=>r.fulfill({json}))
 await mock('dashboard',d)
 await mock('fleet',{session:'Test',vehicles:[],missing:[]})
 await mock('sites',{session:'Test',sites:miners.map(m=>site(m,'extractor')),missing:[]})
 await register(p)
 await click('Productiedashboard')
 const tile=p.locator('[data-widget=active]')
 await tile.getByLabel('Filter',{exact:true}).click()
 await tile.getByLabel('Machinetype').selectOption({label:'Alle miners'})
 await tile.getByLabel('Filter',{exact:true}).click()
 await tile.getByText('1 / 6 actief').click()
 const dialog=p.locator('dialog.details')
 await dialog.getByText('Geen stroomaansluiting').waitFor()
 assert.equal(await dialog.locator('article').count(),5)
 await dialog.getByRole('searchbox').fill('Miner2')
 assert.equal(await dialog.locator('article').count(),1)
 await dialog.getByText(/Uitvoerbuffer vol/).waitFor()
 await dialog.getByText('Toon op kaart').click()
 await p.locator('.unexplored').getByText('Toon hele wereld').click()
 await p.locator('.site-info').getByText(/X 250 m/).waitFor()
 const box=await p.locator('main.map').boundingBox()
 const pin=await p.locator('.building.picked').boundingBox()
 assert.ok(Math.abs((pin.x+pin.width/2)-(box.x+box.width/2))<2)
 assert.deepEqual(errors,[])
 console.log('Diagnostics, filter, search, exploration and selected centered machine OK')
}finally{await b.close()}
