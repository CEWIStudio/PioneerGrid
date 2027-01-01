// Isolated test stack with two FRM players at the first two resource types.
import {register,url} from './profile.test.mjs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
assert.equal(url,'http://127.0.0.1:5181')
const b=await chromium.launch({channel:'msedge',headless:true})
const p=await b.newPage({viewport:{width:1600,height:900}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(7500)
const click=name=>p.getByRole('button',{name,exact:true}).click()
try{
 await register(p)
 await click('Productiedashboard')
 await p.locator('.monitor').getByText('125 MW',{exact:true}).first().waitFor()
 const map=()=>p.locator('.monitor .top').getByText('Wereldkaart').click()
 await map()
 await p.locator('.locate').nth(1).waitFor()
 await p.locator('.picker .option').nth(1).waitFor({state:'attached'})
 const n=await p.locator('.picker .option').count()
 assert.ok(n<15)
 await p.locator('.fog').waitFor()
 await p.locator('.reveal button').last().click()
 assert.equal(await p.locator('.picker .option').count(),15)
 await p.locator('.reveal button').first().click()
 assert.equal(await p.locator('.picker .option').count(),n)
 console.log('Two players and limited resources OK')
 await p.route(/\/api\/(fleet|sites|dashboard|online)(\?|$)/,r=>r.fulfill({status:503,body:'{}'}))
 await p.reload()
 await click('Productiedashboard')
 await p.locator('.preview-note').getByText(/FRM offline/).waitFor()
 await p.locator('.monitor').getByText('125 MW',{exact:true}).first().waitFor()
 await map()
 await p.getByText(/Laatst bekende positie/).first().waitFor()
 await p.locator('.locate').nth(1).waitFor()
 await p.locator('.picker .option').nth(1).waitFor({state:'attached'})
 assert.equal(await p.locator('.picker .option').count(),n)
 console.log('Offline power, positions and discoveries OK')
 await click('Editor')
 await click('Mijn profiel')
 for(const [code,label] of [['en','My worlds'],['de','Meine Welten'],['es','Mis mundos']]){
  await p.locator('.account select').first().selectOption(code)
  await p.locator('h2').filter({hasText:label}).first().waitFor()
 }
 await p.getByText('Guardado',{exact:true}).first().waitFor()
 await p.evaluate(()=>localStorage.removeItem('pioneergrid.loginLanguage'))
 await p.reload()
 await p.getByRole('button',{name:'Mapa del mundo',exact:true}).waitFor()
 assert.deepEqual(errors,[])
 console.log('Profile languages OK')
}catch(e){console.log(errors,(await p.locator('body').innerText()).slice(0,480));throw e}
finally{await b.close()}
