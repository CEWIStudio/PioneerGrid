import {chromium} from 'playwright-core'
import {register,url} from './profile.test.mjs'
import {site} from '../../server/fleet.mjs'
import assert from 'node:assert/strict'
assert.equal(url,'http://127.0.0.1:5181')
const location={x:54250,y:-17500,z:0}
const machines=[
 ['Miner Mk.1',-7000,{IsProducing:false,PowerInfo:{HasPower:false}}],
 ['Miner Mk.2',-7000,{IsProducing:true}],
 ['Miner Mk.3',7000,{IsPaused:true}],
 ['Constructor',11000,{IsProducing:false}],
 ['Miner Mk.2',-12000,{}],
 ['Refinery',30000,{IsProducing:false}]
].map(([Name,dx,data],i)=>site({Name,ID:'F'+i,location:{...location,x:location.x+dx},...data},Name.startsWith('Miner')?'extractor':'factory'))
const snapshot={session:'Map',sites:machines,missing:[]}
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await b.newPage({viewport:{width:1600,height:950}})
 p.setDefaultTimeout(6500)
 const mock=(path,json)=>p.route('**/api/'+path,r=>r.fulfill({json}))
 const label=name=>p.locator('.fleet').getByLabel(name,{exact:true})
 const select=(name,value)=>label(name).selectOption({label:value})
 await mock('exploration?*',{scope:'sample',cursor:1,points:[[location.x,location.y]]})
 await mock('fleet',{session:'Map',vehicles:[site({Name:'Test',ID:'p',Online:true,location},'player')],missing:[]})
 await mock('sites',snapshot)
 await register(p)
 await p.getByRole('button',{name:'Wereldkaart',exact:true}).click()
 await p.locator('.filters').getByText('Machines · 5 / 5').waitFor()
 assert.equal(await label('Machinetype').getByText('Refinery').count(),0)
 await p.locator('.building').filter({hasText:'2■▶'}).waitFor()
 await select('Machinetype','Alle miners')
 await label('Status').selectOption('Stilstaand')
 assert.equal(await label('Machines').innerText(),'2')
 assert.equal(await p.locator('.building.extractor').count(),2)
 if(process.env.MAP_PREVIEW)await p.locator('.fleet').screenshot({path:process.env.MAP_PREVIEW})
 await p.getByLabel('Inzoomen',{exact:true}).click()
 assert.equal(await p.locator('.building.extractor').count(),2)
 await p.locator('.building[title*="Geen stroom"]').click()
 await p.locator('.site-info').getByText('Geen stroom').waitFor()
 await p.locator('.legend button').filter({hasText:'Gepauzeerd'}).click()
 assert.equal(await p.locator('.site-info').count(),0)
 assert.equal(await p.locator('.building').innerText(),'Ⅱ')
 await select('Status','Status onbekend')
 assert.equal(await p.locator('.building').innerText(),'?')
 await p.locator('.reveal button').last().click()
 await select('Machinetype','Refinery')
 await p.locator('.reveal button').first().click()
 assert.equal(await label('Machinetype').inputValue(),'')
 await p.route('**/api/sites',r=>r.fulfill({status:503}))
 await mock('last?feed=sites',{...snapshot,offlineAt:Date.now()-60000})
 await label('Live voertuigen').click()
 await label('Live voertuigen').click()
 await p.locator('.filters').getByText(/Laatste meting/).waitFor()
 await p.locator('.building.cached').first().waitFor()
 console.log('Machine filters, mixed clusters, diagnosis, fog and offline state OK')
}finally{await b.close()}
