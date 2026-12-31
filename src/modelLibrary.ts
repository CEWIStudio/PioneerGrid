import type {Building3D} from './factoryScene.ts'

// GLB filenames, save class identifiers and FRM display names share a key.
// Only collapse Mk.1 where the base machine has no distinct tiers.
export function modelKey(name:string){
 const key=name.replace(/\.glb$/i,'').replace(/^(Build|SM)_/i,'').replace(/_C$/i,'')
  .toLowerCase().replace(/[\s._-]/g,'')
 return key.replace(/^(smelter|constructor|assembler|foundry|manufacturer)mk1$/,'$1')
  .replace(/^storagecontainer$/,'storagecontainermk1').replace(/^industrialstoragecontainer$/,'storagecontainermk2')
  .replace(/^waterextractor$/,'waterpump').replace(/^oilextractor$/,'oilpump')
  .replace(/^refinery$/,'oilrefinery').replace(/^coalpoweredgenerator$/,'generatorcoal')
}
export const buildingKey=(s:Building3D)=>modelKey(s.className||s.name)

async function store<T>(mode:IDBTransactionMode,run:(s:IDBObjectStore)=>IDBRequest<T>){
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const open=indexedDB.open('pioneergrid-local-models',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('models')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>resolve(open.result)
 })
 try{
  return await new Promise<T>((resolve,reject)=>{
   const tx=db.transaction('models',mode)
   const req=run(tx.objectStore('models'))
   tx.oncomplete=()=>resolve(req.result)
   tx.onabort=()=>reject(tx.error)
  })
 }finally{db.close()}
}
export const savedKeys=async()=> (await store('readonly',s=>s.getAllKeys())).map(String)
export const recallModel=(key:string):Promise<File|undefined>=>store('readonly',s=>s.get(key))
export const saveModel=(key:string,file:File)=>store('readwrite',s=>s.put(file,key))
export const forgetModel=(key:string)=>store('readwrite',s=>s.delete(key))

export type SharedModel={name:string,version:string}
export async function serverModel(name:string,version:string,method:'GET'|'PUT'|'DELETE',file?:File){
 const result=await fetch('/api/models/'+encodeURIComponent(name)+'?version='+encodeURIComponent(version),{
  method,headers:{'X-PioneerGrid':'1',...(file?{'Content-Type':'model/gltf-binary'}:{})},body:file
 })
 if(!result.ok)throw Error(String(result.status))
 if(method==='GET')return new File([await result.blob()],name+'.glb',{type:'model/gltf-binary'})
}
