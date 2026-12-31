import {chromium} from 'playwright-core'
import {register,url} from './profile.test.mjs'
import {testModel} from './model.fixture.mjs'
import assert from 'node:assert/strict'
assert.equal(url,'http://127.0.0.1:5181')
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
const headers={'X-PioneerGrid':'1',Origin:url,'Content-Type':'model/gltf-binary'}
async function open(){
 const p=await browser.newPage({viewport:{width:1500,height:950}})
 p.setDefaultTimeout(7500)
 await register(p)
 await p.getByRole('button',{name:'Wereldkaart',exact:true}).click()
 await p.getByRole('button',{name:'Fabriek in 3D'}).click()
 await p.getByText('Demo starten',{exact:true}).click()
 await p.locator('.shared summary').click()
 return p
}
try{
 const owner=await open()
 const data=testModel()
 const endpoint=url+'/api/models/smelter'
 assert.equal((await owner.request.put(endpoint,{headers,data:Buffer.from('bad')})).status(),422)
 await owner.locator('.shared input').setInputFiles({name:'Build_SmelterMk1_C.glb',mimeType:'model/gltf-binary',buffer:data})
 await owner.locator('.shared .matched').waitFor()
 const reader=await open()
 await reader.locator('.shared .matched').waitFor()
 assert.equal(await reader.locator('.shared input').count(),0)
 const index=await (await reader.request.get(url+'/api/models',{headers})).json()
 assert.equal(index.admin,false)
 const route=endpoint+'?version='+index.models[0].version
 assert.deepEqual(await (await reader.request.get(route,{headers})).body(),data)
 assert.equal((await reader.request.put(route,{headers,data})).status(),403)
 assert.equal((await reader.request.delete(route,{headers})).status(),403)
 assert.equal((await fetch(route,{headers})).status,401)
 console.log('Shared GLB loaded on second profile, invalid and unauthorized writes blocked')
}finally{await browser.close()}
