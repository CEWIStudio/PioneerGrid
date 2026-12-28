import sharp from 'sharp'
import {PMTiles} from 'pmtiles'
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'

const data=readFileSync(process.argv[2])
const source=new PMTiles({
 getKey:()=> 'atlas',
 async getBytes(start,length){return {data:data.buffer.slice(data.byteOffset+start,data.byteOffset+start+length)}}
})
const {grid}=await source.getMetadata()
if(grid.tile_px!==512||grid.grid_origin_cm.join()!=='-467871,-526962'||grid.levels[7].cm_per_px!==16)throw Error('Unexpected map grid')
sharp.cache(false)
sharp.concurrency(1)
const path=(z,x,y)=>'public/maps/realisticLayer/'+z+'/'+x+'/'+y+(z===7?'.avif':'.webp')
for(let z=7;z>=2;z--){
 const jobs=[]
 const start=Math.floor(2**z/8),end=2**z-start
 for(let x=start;x<end;x++){
  mkdirSync('public/maps/realisticLayer/'+z+'/'+x,{recursive:true})
  for(let y=start;y<end;y++){
   const file=path(z,x,y)
   if(existsSync(file))continue
   jobs.push(async()=>{
    if(z===7){
     const tile=await source.getZxy(z,x,y)
     if(!tile)throw Error(file)
     writeFileSync(file,Buffer.from(tile.data))
     return
    }
    const parts=[]
    for(let i=0;i<2;i++)for(let j=0;j<2;j++){
     const child=path(z+1,2*x+i,2*y+j)
     if(existsSync(child))parts.push({left:256*i,top:256*j,input:await sharp(child).resize(256).raw().removeAlpha().toBuffer(),raw:{width:256,height:256,channels:3}})
    }
    const bytes=await sharp({create:{width:512,height:512,channels:4,background:'#00000000'}}).composite(parts).webp({quality:87,effort:2}).toBuffer()
    writeFileSync(file,bytes)
   })
  }
 }
 console.log(z,jobs.length)
 await Promise.all(Array.from({length:6},async()=>{while(jobs.length)await jobs.pop()()}))
}
