import {language,tr} from './i18n'
import {computed,onUnmounted,ref,shallowRef,type InjectionKey} from 'vue'
import {api,type Progress,type World} from './account'
import {headerInfo} from './readSave'
import {imported,withProgress,type Snapshot} from './unlocks'

type Folder={values:()=>AsyncIterable<FileSystemHandle>}
type Mode='file'|'auto'|'live'
const pick=(window as Window & {showDirectoryPicker?:()=>Promise<Folder>}).showDirectoryPicker
export const syncKey:InjectionKey<ReturnType<typeof useSync>>=Symbol('sync')

export function useSync(getProgress:()=>Progress,world:World){
 const preview=shallowRef<Snapshot>()
 const mode=ref<Mode>('file'),active=ref(''),status=ref(''),error=ref(''),busy=ref(false)
 const replace=ref(false)
 const next=computed(()=>preview.value?withProgress(getProgress(),preview.value,replace.value):undefined)
 let folder:Folder|undefined,stamp=0,epoch=0,timer=0,cancel:(()=>void)|undefined
 function stop(){
  epoch++
  clearInterval(timer)
  cancel?.()
  folder=undefined
  active.value=status.value=error.value=''
  preview.value=undefined
  busy.value=replace.value=false
 }
 onUnmounted(stop)
 function parse(file:File){
  return new Promise<Snapshot>((resolve,reject)=>{
   const worker=new Worker(new URL('./save.worker.ts',import.meta.url),{type:'module'})
   const finish=(result?:Snapshot)=>{
    worker.terminate()
    cancel=undefined
    if(result)resolve(result)
    else reject(Error('Kan deze save niet lezen. Kies een volledige .sav uit versie 1.0–1.2 van maximaal 128 MB.'))
   }
   cancel=()=>finish()
   worker.onerror=()=>finish()
   worker.onmessage=e=>finish(e.data)
   worker.postMessage(file)
  })
 }
 async function newest(dir:Folder,session:string){
  let candidate:File|undefined
  for await(const entry of dir.values()){
   if(entry.kind!=='file'||!/_autosave_\d+\.sav$/i.test(entry.name))continue
   const f=await (entry as FileSystemFileHandle).getFile()
   if(f.lastModified<=stamp||f.lastModified<=(candidate?.lastModified??0))continue
   if(session){
    const header=headerInfo(new Uint8Array(await f.slice(0,4194304).arrayBuffer()))
    if(header.session!==session)continue
   }
   candidate=f
  }
  return candidate
 }
 async function read(source:Mode,file?:File){
  const token=epoch
  busy.value=true
  error.value=''
  try{
   if(source==='auto'){
    if(!folder){
     const result=await pick!.call(window)
     if(token!==epoch)return
     folder=result
    }
    file=await newest(folder,active.value)
    if(token!==epoch)return
    if(!file){
     if(!active.value)throw Error('Geen autosave gevonden. Kies de spelersmap met de .sav-bestanden.')
     return
    }
   }
   const result:Snapshot=source==='live'?await api('frm',undefined,'GET',world):await parse(file!)
   if(token!==epoch)return
   if(active.value&&result.session!==active.value){
    stop()
    error.value='Andere spelsessie gedetecteerd. Koppel de juiste wereld opnieuw.'
    return
   }
   imported(result)
   if(file)stamp=file.lastModified
   if(!active.value)preview.value=result
   else{
    const p=getProgress()
    const merged=withProgress(p,result)
    if(p.tier<0)merged.tier=-1
    if((['tier','milestones','research','alts'] as const).some(key=>JSON.stringify(merged[key])!==JSON.stringify(p[key])))Object.assign(p,merged)
    status.value=tr('Gecontroleerd om ')+new Date().toLocaleTimeString(language.value)
   }
  }catch(e){
   if(epoch===token&&(e as Error).name!=='AbortError')error.value=source==='live'?'Geen bruikbare vrijgaven ontvangen. Controleer of de juiste wereld geladen is en probeer opnieuw.':(e as Error).message
  }finally{if(epoch===token)busy.value=false}
 }
 function begin(source:Mode,file?:File){
  stop()
  stamp=0
  mode.value=source
  return read(source,file)
 }
 function confirm(){
  if(!next.value||!preview.value)return
  Object.assign(getProgress(),next.value)
  if(mode.value!=='file'){
   active.value=preview.value.session
   timer=window.setInterval(()=>{if(!busy.value)void read(mode.value)},15000)
  }
  status.value='Voortgang toegepast'
  preview.value=undefined
  replace.value=false
 }
 return {preview,mode,active,status,error,busy,next,replace,canPick:!!pick,begin,stop,confirm}
}
