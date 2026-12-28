import {onMounted,onUnmounted,ref,type InjectionKey} from 'vue'
import {api,type World,type VehicleTime} from './account'
type Status={enabled:boolean,vehicles:VehicleTime[],session?:string,message?:string}
export const journeyKey:InjectionKey<ReturnType<typeof useJourneys>>=Symbol('journeys')
export function useJourneys(world:World){
 const data=ref<Status>({enabled:false,vehicles:[]})
 const error=ref(''),busy=ref(false)
 let timer=0,version=0
 async function update(enabled?:boolean){
  clearTimeout(timer)
  const id=++version
  busy.value=enabled!==undefined
  try{
   const status:Status=await api('journeys',enabled===undefined?undefined:{enabled},enabled===undefined?'GET':'POST',world)
   if(id!==version)return
   data.value=status
   error.value=''
   if(world.role)return
   for(const r of world.routes??[]){
    if(!r.tracked)continue
    const v=status.vehicles.find(v=>v.vehicle===r.tracked?.vehicle)
    if(v?.seconds&&v.at!==r.tracked.at)r.tracked={...v,next:undefined,steps:undefined}
   }
  }catch(e){if(id===version)error.value=(e as Error).message}
  finally{
   if(id===version){
    busy.value=false
    if(data.value.enabled||error.value&&enabled===undefined)timer=window.setTimeout(()=>update(),error.value?15000:5000)
   }
  }
 }
 onMounted(()=>update())
 onUnmounted(()=>{version++;clearTimeout(timer)})
 return {data,busy,error,update,shared:!!world.role}
}
