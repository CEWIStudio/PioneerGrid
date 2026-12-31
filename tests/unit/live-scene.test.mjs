import test from 'node:test'
import assert from 'node:assert/strict'
import {decodeScene} from '../../src/liveScene.ts'
import {liveScene} from '../../server/livelink.mjs'

const row=(id,kind,path=[])=>[id,'Build_Wall_C',kind,100,200,300,10,-90,20,1,1,1,20,800,400,0,0,200,0,
 'Desc_Concrete_C','SwatchDesc_Slot1_C','None','123456','xyz',0,path]
test('LiveLink behoudt rotatie, afwerking en wereldcoördinaten en koppelt machines maar één keer',()=>{
 const state={id:'factory-a',state:'Actief'}
 const rows=[row('a','part'),row('b','wall'),row('c','pipe',[0,0,0,25,30,40,50,45,20]),row('d','lift',[]),null]
 const result=decodeScene({rows},[state])
 assert.equal(result.machines.get(state.id).state,state.state)
 assert.equal(result.parts.length,1)
 const [p]=result.parts
 assert.deepEqual([p.rotation,p.shape.pitch,p.shape.roll],[-90,10,20])
 assert.equal(p.shape.primary,'#123456')
 assert.equal(p.shape.secondary,undefined)
 assert.equal(p.shape.material,'Concrete')
 assert.equal(result.lines[0].pipe,true)
 assert.deepEqual(result.lines[0].path[1],{x:25,y:30,z:40})
 assert.equal(result.skipped,2)
 assert.equal(decodeScene({rows:[]},[]).parts.length,0)
})
test('LiveLink stuurt de sleutel alleen naar de geconfigureerde host en deelt gelijktijdige scans',async()=>{
 let calls=0
 const scene=liveScene(async(url,path,headers)=>{
  calls++
  assert.equal(url,'http://host.docker.internal:8080')
  assert.equal(headers['X-FRM-Authorization'],'test')
  assert.equal(path,'api/getPioneerGridScene')
  return {version:1,rows:'[]',token:'secret'}
 },()=>[{origin:'http://host.docker.internal:8080',alias:'http://192.168.1.2:8080',token:'test'}])
 await assert.rejects(scene('http://192.168.1.3:8080'))
 const [result]=await Promise.all([scene('http://192.168.1.2:8080'),scene('http://host.docker.internal:8080')])
 assert.deepEqual(result,{rows:[],scanMs:undefined})
 assert.equal(calls,1)
})
