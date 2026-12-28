import sharp from 'sharp'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'

for(const [layer,min,max,size] of [['realisticLayer',2,7,512],['gameLayer',3,6,256]]){
 let bytes=0,count=0
 const jobs=[]
 for(let z=min;z<=max;z++){
  const n=layer==='realisticLayer'?2**z:5*2**(z-3)
  const pad=layer==='realisticLayer'?Math.floor(n/8):0
  for(let x=pad;x<n-pad;x++)for(let y=pad;y<n-pad;y++){
   const file='public/maps/'+layer+'/'+z+'/'+x+'/'+y+(z===7?'.avif':'.webp')
   jobs.push(async()=>{
    const m=await sharp(file).metadata()
    assert.equal(m.width,size,file)
    assert.equal(m.height,size,file)
    bytes+=statSync(file).size
    count++
   })
  }
 }
 await Promise.all(Array.from({length:6},async()=>{while(jobs.length)await jobs.pop()()}))
 console.log(layer,count,bytes,'bytes')
}
