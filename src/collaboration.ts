import type {World,Profile} from './account'
export const roleNames={admin:'Beheerder',editor:'Speler',viewer:'Kijker'}
export type Member={owner:string,world:string,member:string,role:keyof typeof roleNames,accepted:number,title:string}
export const copy=<T>(v:T):T=>JSON.parse(JSON.stringify(v))
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
// Merge separate factories independently. Never combine competing graph edits.
export function reconcile(base:Profile,local:Profile,remote:Profile,recoverySuffix=' · privé herstelkopie'){
 const merged=copy(remote)
 const backups:World[]=[]
 function choose<T>(before:T,mine:T,theirs:T):T{
  if(same(before,mine))return theirs
  if(same(before,theirs)||same(mine,theirs))return mine
  throw Error('conflict')
 }
 for(const mine of local.worlds){
  const before=base.worlds.find(w=>w.id===mine.id)
  if(same(before,mine))continue
  const result=merged.worlds.find(w=>w.id===mine.id)
  if(!before&&!result){merged.worlds.push(copy(mine));continue}
  try{
   if(!before||!result||result.role!==before.role)throw Error()
   const items:World['items']=[]
   for(const id of new Set([...result.items,...mine.items].map(f=>f.id))){
    const f=choose(before.items.find(i=>i.id===id),mine.items.find(i=>i.id===id),result.items.find(i=>i.id===id))
    if(f)items.push(f)
   }
   const routes=choose(before.routes,mine.routes,result.routes)
   if(!items.length||routes?.some(r=>![r.target,r.source].every(id=>items.some(i=>i.id===id))))throw Error()
   const next={...result,items,routes,progress:choose(before.progress,mine.progress,result.progress),
    frm:choose(before.frm,mine.frm,result.frm),onlineId:choose(before.onlineId,mine.onlineId,result.onlineId)}
   for(const k of ['active','mapLayer','layers','widgets'] as const)if(!same(before[k],mine[k]))Object.assign(next,{[k]:mine[k]})
   if(!items.some(i=>i.id===next.active))next.active=items[0].id
   Object.assign(result,next)
  }catch{
   backups.push({name:mine.name+recoverySuffix,privatePlan:true,id:crypto.randomUUID(),active:mine.active,
    items:mine.items,routes:mine.routes,progress:mine.progress})
  }
 }
 merged.worlds.push(...backups)
 if(base.active!==local.active&&merged.worlds.some(w=>w.id===local.active))merged.active=local.active
 if(base.language!==local.language)merged.language=local.language
 if(base.displayName!==local.displayName)merged.displayName=local.displayName
 return {merged,conflict:backups.length>0}
}
