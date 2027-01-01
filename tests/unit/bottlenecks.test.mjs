import {localizeResponse} from '../../src/apiMessages.ts'
import assert from 'node:assert/strict'
import {dashboard} from '../../server/monitor.mjs'
import {analyze} from '../../src/bottlenecks.ts'
const Name='Iron Ore'
const miner={Name:'Miner Mk.1',IsProducing:true,production:[{Name,CurrentProd:30,MaxProd:60}]}
const smelter={Name:'Smelter',IsProducing:true,ingredients:[{Name,CurrentConsumed:40,MaxConsumed:90}]}
async function check(source,sink){
 const d=await dashboard(async key=>({getExtractor:[source,{...miner,IsPaused:true}],getFactory:[sink]}[key]??[]),async()=>'Test')
 localizeResponse('dashboard',d)
 return analyze(d.machines,d.flows,false)
}
const [issue]=await check(miner,smelter)
assert.equal(issue.gap,30)
assert.equal(issue.flow.supply,60)
assert.equal(issue.rows.length,2)
assert.equal(analyze(issue.rows,[issue.flow],true).length,0)
const [idle]=await check(miner,{...smelter,ingredients:[{Name,CurrentConsumed:40,MaxConsumed:50}]})
assert.equal(idle.gap,10)
assert.match(idle.action,/bestaande capaciteit/)
assert.equal((await check(miner,{...smelter,ingredients:[{Name,CurrentConsumed:20}]})).length,0)
const [route]=await check({...miner,IsProducing:false,OutputInventory:[{Name,Amount:100,MaxAmount:100}]},{...smelter,IsProducing:false,InputInventory:[]})
assert.equal(route.title,'Mogelijk transportprobleem')
assert.equal(route.rows[0].name,miner.Name)
const [power]=await check({...miner,IsProducing:false,PowerInfo:{HasPower:false}},smelter)
assert.equal(power.title,'Geen stroom')
