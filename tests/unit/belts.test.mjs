import assert from 'node:assert/strict'
import {beltAnalysis} from '../../server/belts.mjs'
const Name='Iron Ore'
const miner=(ID,MaxProd)=>({ID,production:[{Name,MaxProd}]})
const sink=(ID,MaxConsumed)=>({ID,ingredients:[{Name,MaxConsumed}]})
const belt=(ID,ConnectedTo0,ConnectedTo1,ItemsPerMinute=60)=>({ID,ConnectedTo0,ConnectedTo1,ItemsPerMinute})
const run=(getBelts,getLifts=[],getExtractor=[miner('a',180)],getFactory=[sink('b',150)])=>beltAnalysis({getBelts,getLifts,getExtractor,getFactory})
const direct=belt('x','a','b')
assert.equal(run([direct]).issues[0].upgrade,3)
assert.equal(run([direct],[],[miner('a',60)]).issues.length,0)
assert.equal(run([direct],[],[miner('a',120)]).issues[0].upgrade,2)
assert.equal(run([direct],[],[miner('a',1500)],[sink('b',1600)]).issues[0].upgrade,0)
assert.equal(run([{...direct,Connected1:false}]).checked,0)
assert.equal(run([{...direct,ConnectedTo0:undefined}]).checked,0)
assert.equal(run([direct],[],[miner('a',180)],[{ID:'b',ingredients:[{Name:'Coal',MaxConsumed:180}]}]).checked,0)
assert.equal(run([belt('x','a','y'),belt('y','z','b')]).checked,0)
const chain=run([belt('x','a','Lift',270),belt('y','Lift','b',120)],[belt('Lift','x','y')])
assert.equal(chain.checked,3)
assert.deepEqual(chain.issues.map(i=>i.id).sort(),['Lift','y'])
const split='Build_ConveyorAttachmentSplitter_C_1'
const branches=[belt('x','a',split),belt('y',split,'b'),belt('z',split,'c')]
const sinks=[sink('b',90),sink('c',60)]
assert.deepEqual(run(branches,[],undefined,sinks).issues.map(i=>i.required),[90,150])
assert.deepEqual(run(branches,[],[miner('a',100)],sinks).issues.map(i=>i.required),[100])
const merge='Build_ConveyorAttachmentMerger_C_1'
const merged=run([belt('x','a',merge),belt('y','c',merge),belt('z',merge,'b')],[],[miner('a',60),miner('c',60)])
assert.deepEqual(merged.issues.map(i=>i.required),[120])

const assembler={ID:'b',ingredients:[{Name,MaxConsumed:150},{Name:'Coal',MaxConsumed:60}]}
const parallel=[direct,belt('z','c','b')]
assert.equal(run(parallel,[],[miner('a',180),miner('c',60)],[assembler]).checked,0)
const coal={ID:'c',production:[{Name:'Coal',MaxProd:60}]}
assert.equal(run(parallel,[],[miner('a',180),coal],[assembler]).issues[0].upgrade,3)
