import {chromium} from 'playwright-core'
import {register,url} from './profile.test.mjs'
import {dashboard} from '../../server/monitor.mjs'
import {site} from '../../server/fleet.mjs'
import assert from 'node:assert/strict'
assert.equal(url,'http://127.0.0.1:5181')
const Name='Iron Ore'
const miner={ID:'M',Name:'Miner Mk.1',IsProducing:true,location:{x:20000,y:30000},production:[{Name,CurrentProd:60,MaxProd:60}]}
const smelter={ID:'S',Name:'Smelter',IsProducing:false,location:{x:25000,y:30000},InputInventory:[],ingredients:[{Name,CurrentConsumed:0,MaxConsumed:90}]}
const d=await dashboard(async key=>({getExtractor:[miner],getFactory:[smelter]}[key]??[]),async()=>'Test')
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await b.newPage({viewport:{width:1600,height:950}})
 p.setDefaultTimeout(7500)
 const click=name=>p.getByRole('button',{name,exact:true}).click()
 const mock=(path,json)=>p.route('**/api/'+path,r=>r.fulfill({json}))
 await mock('dashboard',d)
 await mock('fleet',{session:'Test',vehicles:[],missing:[]})
 await mock('sites',{session:'Test',sites:[site(miner,'extractor'),site(smelter,'factory')],missing:[]})
 await register(p)
 await click('Productiedashboard')
 await click('Indelen')
 await p.locator('.palette').getByText('Pioneer Assistant',{exact:true}).click()
 await click('Klaar')
 const card=p.locator('[data-widget=assistant] .analysis')
 await card.getByText('Controleer invoer',{exact:true}).waitFor()
 await card.getByLabel('Volgende').click()
 await card.getByText(/−30 st\/min/).waitFor()
 await card.getByLabel('Betrokken machines').selectOption('extractor-M')
 await card.getByLabel('Betrokken machines').selectOption('factory-S')
 await card.getByText('Toon op kaart').click()
 await p.locator('.unexplored').getByText('Toon hele wereld').click()
 await p.locator('.site-info').getByText('Smelter',{exact:true}).waitFor()
 await p.getByRole('button',{name:'Editor',exact:true}).click()
 const segment={ID:'Build_ConveyorBeltMk1_C_1',ConnectedTo0:'M',ConnectedTo1:'S',ItemsPerMinute:60,location0:{x:20200,y:30000,z:300}}
 const faster={...miner,production:[{Name,CurrentProd:60,MaxProd:150}]}
 const live=await dashboard(async key=>({getExtractor:[faster],getFactory:[smelter],getBelts:[segment]}[key]??[]),async()=>'Test')
 await mock('dashboard',live)
 await click('Productiedashboard')
 await card.getByText(/Mk.1 → Mk.2/).waitFor()
 await card.getByText('Begin op kaart').click()
 await p.locator('.unexplored').getByText('Toon hele wereld').click()
 await p.locator('.last-site.segment').waitFor()
 assert.match(await p.locator('.last-site.segment').innerText(),/Build_ConveyorBeltMk1_C_1/)
 console.log('FRM capacity, input diagnosis, machine selection and map OK')
}finally{await b.close()}
