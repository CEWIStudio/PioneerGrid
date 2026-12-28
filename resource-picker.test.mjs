import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',port:0,open:false},plugins:[{
 name:'map-test',resolveId(id){if(id==='/test-picker.js')return id},
 load(id){if(id==='/test-picker.js')return `
 import {createApp,h} from 'vue'
 import MapView from '/src/WorldMap.vue'
 import '/src/style.css'
 createApp({render:()=>h(MapView,{saveWorld:{id:'test'},worldName:'Test',items:[{id:'one',name:'Test'}],active:'one',status:'',layers:JSON.parse(localStorage.layers||'null'),onLayers:a=>localStorage.layers=JSON.stringify(a)})}).mount('#test')`}
}]})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',headless:true})
 const p=await browser.newPage({viewport:{width:1440,height:940}})
 p.setDefaultTimeout(7500)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/map-test.html',r=>r.fulfill({contentType:'text/html',body:'<div id="test"></div><script type="module" src="/test-picker.js"></script>'}))
 await p.route('**/api/**',r=>r.fulfill({status:503,body:'{}'}))
 await p.goto(server.resolvedUrls.local[0]+'map-test.html')
 const full=()=>p.locator('.reveal button').last().click()
 await full()
 await p.getByRole('button',{name:'Wis',exact:true}).click()
 assert.equal(await p.locator('.layer').count(),0)
 await p.locator('.add-resource').click()
 assert.equal(await p.locator('.option').count(),15)
 for(const name of ['koper','zwavel']){
  await p.locator('.find input').fill(name)
  assert.equal(await p.locator('.option').count(),1)
  await p.locator('.option').click()
 }
 await p.locator('.done').click()
 assert.equal(await p.locator('.layer').count(),2)
 await p.locator('.layer').first().getByText('Puur',{exact:true}).click()
 await p.locator('.remove').last().click()
 await p.reload()
 await full()
 assert.equal(await p.locator('.layer').count(),1)
 assert.match(await p.locator('.resource').innerText(),/Copper Ore/)
 assert.equal(await p.locator('.quality .on').count(),2)
 assert.deepEqual(errors,[])
 console.log('Resource picker: clear, search, multi-select, purity, removal and reload passed')
}finally{await browser?.close();await server.close()}
