// Read only the header and the purchased object array. Keep at most one
// decompressed block plus the array in memory, even on large worlds.
function check(ok:unknown):asserts ok{
 if(!ok)throw Error('Ongeldig, onvolledig of niet ondersteund Satisfactory-bestand.')
}
const text=new TextDecoder()
function reader(data:Uint8Array){
 const view=new DataView(data.buffer,data.byteOffset,data.length)
 function int(offset:number){return view.getInt32(offset,true)}
 let pos=0
 function string(){
  const n=int(pos)
  pos+=4
  const size=n<0?-2*n:n
  check(size<=1048576&&pos+size<=data.length)
  const bytes=data.subarray(pos,pos+size)
  pos+=size
  if(!size)return ''
  check(bytes[size-1]===0)
  return n<0?new TextDecoder('utf-16le').decode(bytes.subarray(0,-2)):text.decode(bytes.subarray(0,-1))
 }
 return {int,string,seek:(i:number)=>{pos=i},position:()=>pos}
}

function purchased(bytes:Uint8Array){
 const r=reader(bytes)
 check(r.int(0)===21&&r.string()==='mPurchasedSchematics'&&r.string()==='ArrayProperty')
 const modern=r.int(r.position())===1
 const size=r.int(modern?70:43)
 r.seek(modern?47:51)
 check(r.string()==='ObjectProperty'&&size>=4&&size<=4*1024*1024)
 const start=modern?75:71
 if(bytes.length<start+size)return
 const count=r.int(start)
 check(count>0&&count<=40000)
 r.seek(start+4)
 const ids:string[]=[]
 for(let i=0;i<count;i++){
  r.string()
  const path=r.string()
  if(path.startsWith('/Game/FactoryGame/'))ids.push(path.slice(path.lastIndexOf('.')+1))
 }
 check(r.position()===start+size)
 return ids
}

async function unpack(input:Uint8Array<ArrayBuffer>,size:number){
 const stream=new Blob([input]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
 const output=new Uint8Array(size)
 let offset=0
 for(;;){
  const {done,value}=await stream.read()
  if(done)break
  check(offset+value.length<=size)
  output.set(value,offset)
  offset+=value.length
 }
 check(offset===size)
 return output
}

export function headerInfo(data:Uint8Array<ArrayBuffer>){
 check(data.length>=64&&data.length<=128*1024*1024)
 const r=reader(data),header=r.int(0),version=r.int(4)
 check((header===13||header===14)&&version>=46&&version<=60)
 r.seek(12)
 if(header===14)r.string()
 r.string()
 r.string()
 const session=r.string()
 check(session.trim()&&session.length<=256)
 return {session,start:r.position()}
}

export async function readSave(data:Uint8Array<ArrayBuffer>){
 const {session,start}=headerInfo(data),r=reader(data)
 let i=start,total=0
 const magic=0x9e2a83c1|0
 while(i<Math.min(data.length-49,4*1024*1024)&&r.int(i)!==magic)i++
 let carry=new Uint8Array(),found=false,ids:string[]|undefined
 const marker=new TextEncoder().encode('mPurchasedSchematics\0')
 while(i<data.length){
  check(i+49<=data.length&&r.int(i)===magic&&r.int(i+4)===0x22222222&&data[i+16]===3)
  const n=r.int(i+17),size=r.int(i+25)
  check(n>0&&n<=262144&&size>0&&size<=131072&&r.int(i+33)===n&&r.int(i+41)===size)
  i+=49
  total+=size
  check(i+n<=data.length&&total<=2**31)
  const chunk=await unpack(data.subarray(i,i+n),size)
  i+=n
  if(ids)continue
  const joined=new Uint8Array(carry.length+chunk.length)
  joined.set(carry)
  joined.set(chunk,carry.length)
  if(!found){
   let offset=4
   while((offset=joined.indexOf(marker[0],offset))!==-1){
    if(joined[offset-4]===21&&marker.every((v,k)=>joined[offset+k]===v))break
    offset++
   }
   found=offset!==-1
   carry=found?joined.slice(offset-4):joined.slice(-32)
  }else carry=joined
  if(found&&carry.length>=80)ids=purchased(carry)
 }
 check(ids?.length)
 return {session,ids}
}
