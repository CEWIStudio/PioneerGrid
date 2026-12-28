import assert from 'node:assert/strict'
import {estimate,duration} from '../../src/hubEstimate.ts'
const costs=[{name:'Concrete',total:200,left:170}]
const products=[{name:'Concrete',stock:50,made:45,used:15}]
function row(items,missing=[],p=products){return estimate(costs,p,missing,items)[0]}
const partial=row({Concrete:60})
assert.equal(partial.need,60)
assert.equal(partial.seconds,120)
assert.equal(duration(partial.seconds),'2 min')
assert.equal(row({Concrete:140}).need,0)
assert.equal(row({Concrete:120},['Productie']).seconds,0)
assert.equal(row({},['Opslag']).need,null)
assert.equal(row(undefined).seconds,null)
assert.equal(row({},['Productie']).seconds,null)
assert.equal(row({},[],[]).seconds,Infinity)
assert.equal(row({},[],[{...products[0],used:50}]).seconds,Infinity)
assert.equal(row({}).seconds,240)
console.log('Inventory, storage, consumption, partial delivery, missing feeds, no production OK')
