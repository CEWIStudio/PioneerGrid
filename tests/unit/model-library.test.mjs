import assert from 'node:assert/strict'
import {testModel} from '../browser/model.fixture.mjs'
import {standaloneGLB} from '../../server/modelLibrary.mjs'
const data=testModel()
assert.equal(standaloneGLB(data),true)
assert.equal(standaloneGLB(data.subarray(0,-1)),false)
const external=Buffer.from(data)
external.write('"uri":',external.indexOf('"min":'))
assert.equal(standaloneGLB(external),false)
const wrongVersion=Buffer.from(data)
wrongVersion.writeUInt32LE(1,4)
assert.equal(standaloneGLB(wrongVersion),false)
