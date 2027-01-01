import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {test} from 'node:test'
import messages from '../../src/translations.json' with {type:'json'}
import {apiMessageKey,localizeResponse} from '../../src/apiMessages.ts'

test('English API labels and legacy snapshots use the same widget keys without translating user data',()=>{
 assert.equal(apiMessageKey('Verification expired. Sign in again.'),'Verificatie verlopen. Meld je opnieuw aan.')
 const data={session:'Power',missing:['Extraction','Productie'],machines:[
  {state:'Idle',reason:'Check input',detail:'Power'},
  {state:'Gepauzeerd',reason:'Gepauzeerd',detail:''}
 ]}
 localizeResponse('last?feed=dashboard',data)
 assert.deepEqual(data.missing,['Winning','Productie'])
 assert.deepEqual(data.machines.map(m=>m.state),['Inactief','Gepauzeerd'])
 assert.equal(data.machines[0].reason,'Controleer invoer')
 assert.equal(data.machines[0].detail,'Power')
 assert.equal(data.session,'Power')
 const map={sites:[{state:'Active'}]}
 localizeResponse('sites?geometry=1',map)
 assert.equal(map.sites[0].state,'Actief')
 const trips={session:'Active',message:'Another game session is active. Waiting for Active'}
 localizeResponse('journeys',trips)
 assert.equal(trips.message,'Andere spelsessie actief. Wachten op Active')
})

const placeholders=text=>(text.match(/\{\w+\}/g)??[]).sort()
test('Every Dutch label has English, German and Spanish text with matching placeholders',()=>{
 for(const [key,translations] of Object.entries(messages)){
  assert.equal(key,key.trim())
  assert.equal(translations.length,3,key)
  for(const text of translations){
   assert.ok(text.trim(),key)
   assert.deepEqual(placeholders(text),placeholders(key),key)
  }
 }
})

test('Literal UI messages and API error responses have dictionary entries',()=>{
 const english=new Set(Object.values(messages).map(row=>row[0]))
 const missing=new Set()
 for(const folder of ['src','server']){
  const root=new URL('../../'+folder+'/',import.meta.url)
  for(const name of readdirSync(root).filter(f=>/\.(vue|ts|mjs)$/.test(f))){
   const source=readFileSync(new URL(name,root),'utf8')
   const pattern=folder==='src'?/\b(?:tr|messageText)\(\s*'([^'\n]+)'\s*[,)]/g:/(?:\berror:\s*|\b(?:bad|fail)\(\d+,\s*)['"](.+?)['"](?=[})])/g
   for(const [,key] of source.matchAll(pattern)){
    if(folder==='src'?!Object.hasOwn(messages,key.trim()):!english.has(key))missing.add(name+' — '+key)
   }
  }
 }
 assert.deepEqual([...missing],[])
})
