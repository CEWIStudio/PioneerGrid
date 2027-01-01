import type {Progress} from './account'
import steps from './milestones.json' with {type:'json'}

export const tiers=Array.from({length:10},(_,i)=>steps.filter(s=>s.tier===i))
export const through=(tier:number)=>steps.filter(s=>s.tier<=tier).map(s=>s.id)
export function selected(p:Progress){return p.milestones??through(p.tier)}
export function hasStep(p:Progress|number,id:string){
 const tier=typeof p==='number'?p:p.tier
 if(tier<0||id==='0-0')return true
 if(typeof p!=='number'&&p.milestones)return p.milestones.includes(id)
 return Number(id.split('-')[0])<=tier
}
export function summary(p:Progress,translate=(key:string)=>key){
 if(p.tier<0)return translate('Alles')
 if(!p.milestones)return translate('Tier')+' '+p.tier
 const partial=steps.some(s=>p.milestones!.includes(s.id)!==(s.tier<=p.tier))
 return partial?p.milestones.length+'/'+steps.length:translate('Tier')+' '+p.tier
}
export const transportStep=(fluid:boolean,mk:number)=>(fluid?['3-1','6-4']:['0-4','2-5','4-2','5-3','7-3','9-5'])[mk-1]
export const stepName=(id:string)=>steps.find(s=>s.id===id)?.name??id
