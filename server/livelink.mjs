import {readFileSync} from 'node:fs'

// Only operator-configured destinations can receive the FRM credential.
export function liveScene(read,config=()=>JSON.parse(readFileSync('/keys/livelink.json','utf8'))){
 const pending=new Map()
 return async url=>{
  const entry=config().find(e=>e.origin===url||e.alias===url)
  if(!entry?.token||new URL(entry.origin).origin!==entry.origin)throw Error()
  if(!pending.has(entry.origin)){
   const task=read(entry.origin,'api/getPioneerGridScene',{'X-FRM-Authorization':entry.token})
    .then(data=>{
     const scene=Array.isArray(data)?data[0]:data
     if(scene?.version!==1||typeof scene.rows!=='string')throw Error()
     const rows=JSON.parse(scene.rows)
     if(!Array.isArray(rows))throw Error()
     return {rows,scanMs:scene.scanMs}
    }).finally(()=>pending.delete(entry.origin))
   pending.set(entry.origin,task)
  }
  return pending.get(entry.origin)
 }
}
