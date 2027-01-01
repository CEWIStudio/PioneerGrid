import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {test} from 'node:test'
import messages from '../../src/translations.json' with {type:'json'}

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
 const missing=new Set()
 for(const folder of ['src','server']){
  const root=new URL('../../'+folder+'/',import.meta.url)
  for(const name of readdirSync(root).filter(f=>/\.(vue|ts|mjs)$/.test(f))){
   const source=readFileSync(new URL(name,root),'utf8')
   const pattern=folder==='src'?/\b(?:tr|messageText)\(\s*'([^'\n]+)'\s*[,)]/g:/\berror:\s*'([^'\n]+)'/g
   for(const [,key] of source.matchAll(pattern)){
    if(!Object.hasOwn(messages,key.trim()))missing.add(name+' — '+key)
   }
  }
 }
 assert.deepEqual([...missing],[])
})
