import {chromium} from 'playwright-core'
import {register} from './profile.test.mjs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage()
 await register(page)
 const result=await page.request.get('/api/frm'.replace('/api/',new URL('/api/',page.url()).href),{headers:{'X-PioneerGrid':'1'}})
 assert.deepEqual(await result.json(),{session:'RemoteTest',ids:['Test_C']})
 console.log('FRM via aparte container OK')
}finally{await browser.close()}
