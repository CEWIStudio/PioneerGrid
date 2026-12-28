import assert from 'node:assert/strict'
import {observe,advance,rates} from '../../server/journeys.mjs'
const train={ID:'Train1',TimeTable:['A','B','C'].map(StationName=>({StationName})),TimeTableIndex:0}
const truck={ID:'BP_Truck_12',Route:[{Name:'A'},{Name:'Waypoint',IsStation:false},{Name:'B'}],NextStopIndex:1}
assert.equal(observe(truck,'truck').index,1)
assert.equal(observe({...truck,NextStopIndex:2},'truck').index,1)
assert.equal(observe({...truck,Autopilot:false},'truck'),undefined)
assert.equal(observe({...train,Derailed:true},'train'),undefined)
assert.notEqual(observe(train,'train').key,observe({...train,TimeTable:train.TimeTable.slice(1)},'train').key)
function rounds(samples){
 let state
 const results=[]
 for(const [second,index,when=second] of samples){
  state=advance(state,observe({...train,TimeTableIndex:index},'train'),second,when*1000)
  if(state.elapsed)results.push(state.elapsed)
 }
 return results
}
assert.deepEqual(rounds([[0,1],[5,2],[10,2],[15,0],[20,1],[25,2],[30,0],[35,1],[40,2]]),[20,15])
assert.deepEqual(rounds([[0,1],[5,2],[10,0],[15,2],[20,0]]),[])
assert.deepEqual(rounds([[0,1],[5,2],[10,0],[15,1,60],[20,2,65]]),[])
assert.deepEqual(rounds([[0,1],[5,2],[10,0],[1,1,15],[6,2,20]]),[])
console.log('Stops, waypoints, route changes, interruptions and rollback OK')

function delivery(amounts){
 let state
 for(const [i,n] of amounts.entries()){
  const Inventory=n===null?undefined:[{Name:'Coal',Amount:n}]
  const v=observe({...truck,Inventory,NextStopIndex:i%2},'truck')
  state=advance(state,v,i*5,i*5000)
 }
 return state.completed
}
assert.deepEqual(delivery([50,100,30,100]),[['Coal',70]])
assert.deepEqual(delivery([50,0,0,0]),[])
assert.equal(delivery([50,100,null,10]),null)
assert.deepEqual(rates([{time:10,items:[['Coal',70]]},{time:20,items:[]},{time:5,items:null}]),{validTrips:2,flows:[{name:'Coal',rate:140}]})
console.log('Partial unload, missing cargo and weighted per-minute throughput OK')
