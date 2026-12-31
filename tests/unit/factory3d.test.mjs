import {modelKey} from '../../src/modelLibrary.ts'
import assert from 'node:assert/strict'
import {conveyorLines,site} from '../../server/fleet.mjs'
import {example,levels,floorAt} from '../../src/factoryScene.ts'
const start={x:200,y:400,z:-1800},end={...start,z:40}
assert.equal(site({ID:'S',location:{...start,rotation:90}},'storage').rotation,90)
const lines=conveyorLines([{ID:'L',location0:start,location1:end,ItemsPerMinute:120},{ID:'bad',location0:start}],true)
assert.deepEqual(lines,[{id:'L',start,end,lift:true,speed:120}])
const floors=levels([start,end,{z:null},{z:45}])
assert.deepEqual(floors,[-1800,40])
assert.equal(floorAt(45,floors),1)
assert.equal(levels(example().sites).length,3)

const mid={x:1000,y:500,z:0}
const curved=conveyorLines([{ID:'belt',location0:start,location1:end,SplineData:[end,mid,start]}],false)
assert.deepEqual(curved[0].path,[start,mid,end])

assert.equal(modelKey('Build_MinerMk2_C.glb'),modelKey('Miner Mk.2'))
assert.notEqual(modelKey('Miner Mk.1'),modelKey('Miner Mk.2'))
assert.equal(modelKey('Build_SmelterMk1_C'),modelKey('Smelter.glb'))
assert.equal(modelKey('Build_StorageContainerMk2_C'),modelKey('Industrial Storage Container'))
