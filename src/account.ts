import {apiMessageKey,localizeResponse} from './apiMessages.ts'
export type Progress={tier:number,alts:string[],milestones?:string[],research?:string[]}
export type Entry={grid?:{x:number,y:number},pin?:{x:number,y:number},id:string,raw:string,name:string}
export type MapLayer='realisticLayer'|'gameLayer'|''
export type Widget={id:string,instance?:string,width:number,machine?:string,state?:string,tab?:string,query?:string,balance?:string}
export type DroneTime={station:string,destination:string,seconds:number,session:string,at:number}
export type VehicleTime={stationary?:number,flows?:{name:string,rate:number}[],validTrips?:number,vehicle:string,mode:'truck'|'train',name:string,id:string,stops:string[],next?:string,steps?:number|null,seconds?:number,count?:number,last?:number,at?:number}
export type Route={tracked?:VehicleTime,droneTime?:DroneTime,id:string,source:string,target:string,item:string,limit?:number,
 mode?:'auto'|'belt'|'truck'|'train'|'drone',tier?:number,lanes?:number,vehicles?:number,wagons?:number,minutes?:number,station?:number}
export type Endpoint={ip:string,port:number}
export type World={owner?:string,sharedId?:string,role?:'viewer'|'editor'|'admin',privatePlan?:boolean,onlineId?:string,frm?:Endpoint,routes?:Route[],widgets?:Widget[],id:string,name:string,active:string,items:Entry[],progress:Progress,mapLayer?:MapLayer,layers?:boolean[][]}
export type Profile={language?:import('./i18n').Language,displayName?:string,active:string,worlds:World[]}
export async function api(path:string,body?:object,method=body?'POST':'GET',world?:World){
 const r=await fetch('/api/'+path,{method,headers:{'X-PioneerGrid':'1',...(world?{'X-PioneerGrid-World':world.id,'X-PioneerGrid-Source':world.frm?world.frm.ip+':'+world.frm.port:'default'}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'})
 if(r.status===401&&path==='profile')throw Error('Sessie verlopen. Meld je opnieuw aan.')
 if(r.status===413)throw Error('Profiel te groot om op te slaan.')
 const data=await r.json()
 if(!r.ok)throw Object.assign(Error(apiMessageKey(data.error||'Server niet beschikbaar.')),{status:r.status})
 localizeResponse(path,data)
 return data
}
export function entry(raw:string,defaultName='IJzerproductie'):Entry{
 return {id:crypto.randomUUID(),raw,name:raw?JSON.parse(raw).name:defaultName}
}
export function newWorld(name:string,legacy=false,defaultName='IJzerproductie'):World{
 const first=entry(legacy?localStorage.getItem('pioneergrid.editor.v1')||'':'',defaultName)
 const saved=legacy&&JSON.parse(localStorage.getItem('pioneergrid.factories.v2')||'null')
 const progress=legacy&&JSON.parse(localStorage.getItem('pioneergrid.progress.v1')||'null')
 return {id:crypto.randomUUID(),name,progress:progress||{tier:-1,alts:[]},items:saved?.items||[first],active:saved?.active||first.id}
}
