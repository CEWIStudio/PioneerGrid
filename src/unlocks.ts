import type {Progress} from './account'
import data from './research.json' with {type:'json'}
import {hasStep,selected,tiers,stepName} from './progress.ts'

export const research=data.research
export const isEvent=(s:typeof research[number])=>s.group==='FICSMAS'
export const groups=[...new Set(research.filter(s=>!isEvent(s)).map(s=>s.group))]
export const knows=(p:Progress,id:string)=>p.tier<0||!!p.research?.includes(id)
export const canClock=(p:Progress)=>knows(p,'Research_PowerSlugs_2_C')
export const canBoost=(p:Progress)=>knows(p,'Research_Alien_ProductionBooster_C')
const source=new Map(research.flatMap(s=>s.unlocks.map(n=>[n,s] as const)))
for(const [recipe,base] of Object.entries({
 'FICSMAS Gift':'FICSMAS Gift Tree','Unpackage Turbofuel':'Turbofuel',
 'Compacted Coal Generator':'Compacted Coal','Turbofuel Generator':'Turbofuel',
 'Ionized Fuel Generator':'Ionized Fuel','Rocket Fuel Generator':'Rocket Fuel'
}))source.set(recipe,source.get(base)!)
// These HUB schematics grant a second route to the same recipes.
const fallback=new Map([
 ['Quickwire','5-5'],['Caterium Ingot','5-5'],['Silica','7-1'],['Quartz Crystal','7-1'],
 ['Crystal Oscillator','7-1'],['AI Limiter','7-5'],['High-Speed Connector','7-5'],
 ['Reanimated SAM','9-1'],['SAM Fluctuator','9-1']
])
export const fromResearch=(name:string)=>source.get(name)
export function requirement(p:Progress,r:{name:string,step:string,alt?:boolean,machine:string},machineStep:string,translate=(key:string)=>key){
 if(p.tier<0)return ''
 const node=source.get(r.name)
 if(node){
  const hub=fallback.get(r.name)
  if(!knows(p,node.id)&&!(hub&&hasStep(p,hub)))return node.group+' · '+node.name+(hub?' '+translate('of')+' '+stepName(hub):'')
 }else if(!hasStep(p,r.step))return stepName(r.step)
 const machineNode=source.get(r.machine)
 if(machineNode){
  if(!knows(p,machineNode.id))return machineNode.name
 }else if(!hasStep(p,machineStep))return stepName(machineStep)
 if(r.alt&&!node&&!p.alts.includes(r.name)&&!(r.name==='Distilled Silica'&&p.alts.includes('Quartz Purification')))return translate('Alternatief recept')
 return ''
}

export type Snapshot={session:string,ids:string[]}
export function imported({ids,session}:Snapshot){
 const keys=new Set(ids)
 if(keys.has('Schematic_Alternate_TurboFuel_C'))keys.add('Research_Sulfur_TurboFuel_C')
 if(keys.has('Schematic_Alternate_EnrichedCoal_C'))keys.add('Research_Sulfur_CompactedCoal_C')
 const milestones=Object.entries(data.hub).filter(([id])=>keys.has(id)).map(([,value])=>value)
 const studies=research.filter(s=>keys.has(s.id)).map(s=>s.id)
 const alts=Object.entries(data.alternates).filter(([id])=>keys.has(id)).map(([,value])=>value).filter(name=>!source.has(name))
 if(!session.trim()||(!milestones.length&&!studies.length&&!alts.length&&!keys.has('Schematic_StartingRecipes_C')))throw Error('Geen herkenbare voortgang gevonden.')
 return {milestones,research:studies,alts}
}
export function withProgress(p:Progress,snapshot:Snapshot,replace=false):Progress{
 const incoming=imported(snapshot)
 const combine=(old:string[],next:string[])=>[...new Set(replace?next:[...old,...next])]
 const milestones=combine(selected(p),incoming.milestones)
 const first=tiers.findIndex(group=>group.some(s=>!milestones.includes(s.id)))
 return {tier:first===-1?9:Math.max(0,first-1),milestones,research:combine(p.research??[],incoming.research),alts:combine(p.alts.filter(n=>!source.has(n)),incoming.alts)}
}
