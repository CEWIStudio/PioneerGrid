import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {test} from 'node:test'
import milestones from '../../src/milestones.json' with {type:'json'}
import {icon} from '../../src/model.ts'

test('Every HUB material resolves to a bundled PNG with matching filename case',()=>{
 const folder=new URL('../../public/icons/',import.meta.url)
 const files=new Set(readdirSync(folder))
 const materials=new Set(milestones.flatMap(m=>m.costs.map(c=>c.name)))
 assert.ok(materials.size)
 for(const name of materials){
  const url=new URL(icon(name),'http://localhost')
  assert.ok(url.pathname.startsWith('/icons/'))
  const file=decodeURIComponent(url.pathname.slice('/icons/'.length))
  assert.ok(files.has(file),file)
  assert.equal(readFileSync(new URL(file,folder)).subarray(0,8).toString('hex'),'89504e470d0a1a0a',file)
 }
 assert.equal(icon('Screws'),icon('Screw'))
})
