import sharp from 'sharp'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'

const path=(z,x,y)=>'public/maps/gameLayer/'+z+'/'+x+'/'+y+'.webp'
const base='https://static.satisfactory-calculator.com/imgMap/gameLayer/Stable/'
async function download(x,y){
 for(let attempt=0;attempt<4;attempt++){
  const r=await fetch(base+'6/'+x+'/'+y+'.webp?v=1797951658',{signal:AbortSignal.timeout(20000)})
  if(r.ok){
   const b=Buffer.from(await r.arrayBuffer())
   const m=await sharp(b).metadata()
   if(m.width!==256||m.height!==256||m.format!=='webp')throw Error('Invalid tile')
   return b
  }
  if(r.status<500&&r.status!==429)throw Error(r.status+' '+r.url)
  await wait(Math.max(2**attempt*2000,Number(r.headers.get('retry-after'))*1000))
 }
 throw Error('Download failed '+x+' '+y)
}
for(let z=6;z>=3;z--){
 const jobs=[]
 const count=5*2**(z-3)
 for(let x=0;x<count;x++){
  mkdirSync('public/maps/gameLayer/'+z+'/'+x,{recursive:true})
  for(let y=0;y<count;y++){
   const file=path(z,x,y)
   if(existsSync(file))continue
   jobs.push(async()=>{
    if(z===6){
     writeFileSync(file,await download(x,y))
     await wait(140)
     return
    }
    const parts=[]
    for(let i=0;i<2;i++)for(let j=0;j<2;j++)
     parts.push({input:path(z+1,x*2+i,y*2+j),left:i*256,top:j*256})
    const merged=await sharp({create:{width:512,height:512,channels:4,background:'#00000000'}}).composite(parts).png().toBuffer()
    writeFileSync(file,await sharp(merged).resize(256).webp({quality:92}).toBuffer())
   })
  }
 }
 console.log(z,jobs.length)
 await Promise.all(Array.from({length:3},async()=>{while(jobs.length)await jobs.pop()()}))
}
