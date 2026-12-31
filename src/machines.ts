export type Location={x:number,y:number,z:number|null}
export type MachineRow={id:string,name:string,recipe:string,position:Location|null,state:string,reason:string,detail:string}
export type MachineTarget={segment?:boolean,id:string,session:string,position:Location,name:string}
export const minerGroup='@miners'
export function includesMachine(name:string,filter?:string){
 return !filter||(filter===minerGroup?/^miner(?:$|[ ._-])/i.test(name.trim()):name===filter)
}
export function machineTitle(filter?:string){
 return filter===minerGroup?'Alle miners':filter||'Productie en winning'
}
export function demoMachines(types:{name:string,count:number,active:number,paused:number}[]):MachineRow[]{
 return types.flatMap(t=>Array.from({length:t.count},(_,i)=>{
  const state=i<t.paused?'Gepauzeerd':i<t.count-t.active?'Inactief':'Actief'
  return {id:t.name+' '+(i+1),name:t.name,position:null,recipe:'',state,
   reason:state==='Inactief'?(i%2?'Uitvoerbuffer vol':'Geen stroomaansluiting'):state,detail:''}
 }))
}
