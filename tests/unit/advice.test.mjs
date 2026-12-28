import assert from 'node:assert/strict'
import {forecast,rank,rawNeeds,margin} from '../../src/advice.ts'
import {dashboard} from '../../server/monitor.mjs'
const steps=[30,5,0].map((left,i)=>({name:'Test'+i,done:false,locked:i===2,costs:[{name:'Concrete',left}]}))
const bags=[{items:{Concrete:1}},{items:{Concrete:2}}]
const products=[{name:'Concrete',stock:2,made:10,used:5}]
const ranked=rank(steps,bags,products,[])
assert.deepEqual(ranked.map(g=>g.seconds),[0,300])
assert.equal(rank(steps,null,products,[])[0].seconds,Infinity)
assert.deepEqual(rawNeeds([{name:'Concrete',need:142},{name:'Iron Rod',need:40}],[],[]),[{name:'Limestone',n:426},{name:'Iron Ore',n:40}])
const start={at:0,session:'A',products},end={...start,at:60000,products:[{...products[0],stock:1}]}
assert.equal(forecast(start,end)[0].empty,1)
assert.deepEqual(forecast(start,{...end,session:'B'}),[])
assert.equal(margin({capacity:100,used:55,peak:120}),-20)
const d=await dashboard(async key=>key==='getFactory'?[{Name:'Smelter',IsProducing:false,Ingredients:[{Name:'Iron Ore'}],InputInventory:[]}]:[],async()=>'A')
assert.equal(d.issues[0].detail,'Iron Ore')
console.log('Team, milestone sorting, recipes, missing data, forecast, reserve and diagnosis OK')
