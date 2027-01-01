import sharp from 'sharp'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'

import {layers,tiles} from './tiles.mjs'
for(const layer of layers){
 let bytes=0,count=0
 const jobs=[]
 for(const path of tiles(layer)){
   const file='public/maps/'+path
   jobs.push(async()=>{
    const m=await sharp(file).metadata()
    assert.equal(m.width,layer.size,file)
    assert.equal(m.height,layer.size,file)
    assert.equal(m.format,path.endsWith('.avif')?'heif':'webp',file)
    bytes+=statSync(file).size
    count++
   })
 }
 await Promise.all(Array.from({length:6},async()=>{while(jobs.length)await jobs.pop()()}))
 console.log(layer.name,count,bytes,'bytes')
}
