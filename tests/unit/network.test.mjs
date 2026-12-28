import assert from 'node:assert/strict'
import {machine} from '../../src/model.ts'
import {network} from '../../src/network.ts'
const item='Iron Ore'
const first=machine(item,0,0),second=machine(item,0,300)
const local=machine('Iron Ingot',300,0)
local.data.fixed=true
function site(id,nodes,edges=[]){
 return {id,name:id,raw:JSON.stringify({name:id,version:1,nodes,edges})}
}
const items=[site('producer',[first,second,local],[{source:first.id,target:local.id,item}]),
 site('A',[machine('Iron Ingot',0,0,2)]),site('B',[machine('Iron Ingot',0,0,2)])]
function run(limit){
 const routes=['A','B'].map(target=>({source:'producer',target,item,id:target,limit:target==='B'?limit:undefined}))
 return network(items,routes,{tier:-1,alts:[]})
}
const key=n=>[...producer.plan.machines.values()].find(m=>m.position.y===n.position.y&&m.position.x===n.position.x).id+'|'+item
const producer=run(10).sites.get('producer')
assert.deepEqual(producer.exports.get(key(first)),[{target:'A',rate:30}])
assert.deepEqual(producer.exports.get(key(second)),[{target:'A',rate:30},{target:'B',rate:10}])
assert.equal(producer.plan.spare.get(key(second)),20)
assert.equal(producer.plan.spare.has(key(first)),false)
assert.equal(producer.outputs.find(p=>p.item===item).left,20)
const full=run()
assert.equal(full.rates.get('A'),60)
assert.equal(full.rates.get('B'),30)
assert.equal(full.sites.get('producer').outputs.find(p=>p.item===item).left,0)
console.log('Local use, multiple producers, two destinations and remaining balance OK')

import {freight} from '../../src/freight.ts'
const base={id:'line',source:'producer',target:'A',item}
const plan=(settings,demand=120)=>freight({...base,...settings},demand,{tier:-1,alts:[]})
assert.equal(plan({mode:'belt',tier:1}).limited,true)
assert.equal(plan({mode:'belt',tier:1,lanes:2}).limited,false)
assert.equal(plan({mode:'auto'}).capacity,120)
assert.equal(plan({mode:'truck',minutes:10}).capacity,480)
assert.equal(plan({mode:'train',minutes:10,wagons:3,vehicles:2}).capacity,1920)
assert.equal(plan({mode:'drone',minutes:10,item:'Screw'}).capacity,450)
assert.equal(plan({mode:'drone'}).capacity,null)
assert.equal(plan({mode:'train',minutes:10,item:'Water'}).capacity,240)
assert.equal(plan({mode:'truck',minutes:10,item:'Water'}).capacity,320)
assert.equal(plan({mode:'belt',tier:2,item:'Water'}).capacity,600)
assert.equal(plan({mode:'train',minutes:5,station:40}).stationLimited,true)
const consumer=site('A',[machine('Iron Ingot',0,0,2),machine('Iron Ingot',0,220,2)])
const limited=network([items[0],consumer],[{...base,mode:'belt',tier:1}],{tier:-1,alts:[]})
assert.equal(limited.rates.get('line'),60)
assert.equal(limited.transportPlans.get('line').required,90)
assert.equal(limited.sites.get('producer').outputs.find(p=>p.item===item).left,30)
assert.equal(limited.sites.get('A').inputs[0].left,60)
const noBottleneck=network([items[0],consumer],[{...base,mode:'belt',tier:2}],{tier:-1,alts:[]})
assert.equal(noBottleneck.transportPlans.get('line').limited,false)
assert.equal(noBottleneck.sites.get('A').inputs[0].left,30)
console.log('Belts, pipes, truck, train, drone, multiple sockets and source shortages OK')

const pins=[{id:'producer',pin:{x:-30000,y:0}},{id:'A',pin:{x:30000,y:80000}}]
const timed=(mode,extra={})=>freight({...base,mode,...extra},120,{tier:-1,alts:[]},pins)
assert.equal(timed('drone').timing.distance,1000)
assert.equal(timed('drone').timing.minutes,2.5)
assert.equal(timed('drone').capacity,360)
assert.equal(timed('train').timing.minutes,2.92)
assert.equal(timed('truck').timing.minutes,4.6)
assert.equal(timed('truck',{minutes:10}).capacity,480)
assert.equal(timed('drone',{droneTime:{seconds:120}}).capacity,450)
assert.equal(timed('train',{droneTime:{seconds:120}}).timing.source,'Kaartschatting')
pins[1].pin={x:-30000,y:0}
assert.equal(timed('truck').capacity,null)
console.log('Map distance, modes, manual override and drone times OK')

pins[1].pin={x:30000,y:80000}
const tracked={mode:'train',seconds:240}
assert.equal(timed('train',{tracked}).capacity,800)
assert.equal(timed('train',{tracked}).timing.source,'FRM-gemiddelde')
assert.equal(timed('truck',{tracked}).timing.source,'Kaartschatting')
assert.equal(timed('train',{tracked:{mode:'train'}}).timing.source,'Kaartschatting')
console.log('Measured round trip, vehicle type isolation and fallback OK')
