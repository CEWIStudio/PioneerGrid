import type {MachineRow} from './machines'

export type Flow={
 name:string,made:number|null,used:number|null,supply:number|null,demand:number|null,
 sources:number[],consumers:number[]
}
const actions=new Map([
 ['Zekering uitgevallen','Verlaag de belasting of voeg opwekking toe en herstel de zekering.'],
 ['Geen stroomaansluiting','Sluit de machine aan op een actief stroomnet.'],
 ['Geen stroom','Controleer de stroomtoevoer en de schakelaars van dit net.'],
 ['Geen recept geselecteerd','Kies een recept en sluit de benodigde invoer aan.'],
 ['Controleer invoer','Volg de aanvoer terug naar de producent. Controleer splitsingen en ontbrekende ingrediënten.'],
 ['Uitvoerbuffer vol','Controleer vrije opslag en afnemers voordat je de productie verhoogt.']
])
export type BeltIssue={id:string,product:string,required:number,mk:number,upgrade:number,speed:number,lift:boolean,rows:number[],first:MachineRow['position'],last:MachineRow['position']}
export type BeltReport={total:number,checked:number,partial:boolean,issues:BeltIssue[]}
type Finding={belt?:BeltIssue,key:string,title:string,detail:string,action:string,rows:MachineRow[],priority:number,flow?:Flow,gap?:number}

export function analyze(machines:MachineRow[],flows:Flow[],partial:boolean,belts?:BeltReport){
 const groups=new Map<string,Finding>()
 if(!partial)for(const belt of belts?.issues??[]){
  const key='belt:'+belt.id
  groups.set(key,{key,belt,title:belt.lift?'Lift te traag bij volle belasting':'Band te traag bij volle belasting',
   detail:belt.product+' · '+belt.id,priority:0,rows:belt.rows.map(i=>machines[i]).filter(Boolean),
   action:belt.upgrade?'Controleer ook de andere segmenten op deze route.':'Verdeel de stroom over parallelle lijnen.'})
 }
 for(const m of machines){
  const action=actions.get(m.reason)
  if(m.state!=='Inactief'||!action)continue
  const key=JSON.stringify([m.reason,m.detail,m.name,m.recipe])
  const group=groups.get(key)??{key,title:m.reason,detail:[m.name,m.recipe,m.detail].filter(Boolean).join(' · '),action,rows:[] as MachineRow[],priority:m.reason==='Controleer invoer'||m.reason==='Uitvoerbuffer vol'?3:0}
  group.rows.push(m)
  groups.set(key,group)
 }
 if(!partial)for(const flow of flows){
  const {name,made,used,supply,demand}=flow
  const producers=flow.sources.map(i=>machines[i]).filter(Boolean)
  const consumers=flow.consumers.map(i=>machines[i]).filter(Boolean)
  const full=producers.filter(m=>m.reason==='Uitvoerbuffer vol'&&m.detail.startsWith(name+' '))
  const empty=consumers.filter(m=>m.reason==='Controleer invoer'&&m.detail.split(', ').includes(name))
  const key='flow:'+name
  const rows=[...new Set([...full,...empty,...producers.filter(m=>m.state==='Inactief'),...producers,...consumers])]
  if(full.length&&empty.length){
   groups.set(key,{key,title:'Mogelijk transportprobleem',detail:name,flow,rows,priority:1,
    action:'Volle uitvoer en lege invoer voor hetzelfde product. Controleer of de locaties verbonden zijn en volg de route langs splitsingen en buffers.'})
   continue
  }
  const short=made!==null&&used!==null&&used-made>.01
  if(supply!==null&&demand!==null&&demand-supply>.01){
   groups.set(key,{key,title:'Te weinig capaciteit bij volle belasting',detail:name,flow,rows,priority:short?1:4,gap:demand-supply,
    action:'Controleer eerst gepauzeerde producenten. Verhoog daarna zo nodig de toevoer of verlaag de vraag.'})
  }else if(short&&made!==null&&used!==null){
   groups.set(key,{key,title:'Verbruik hoger dan productie',detail:name,flow,rows,priority:2,gap:used-made,
    action:supply!==null&&supply>=used?'De bestaande capaciteit dekt het huidige verbruik. Controleer stilstand, invoer en afvoer bij de producenten.':'Controleer de aanvoer en de voorraad voordat je uitbreidt.'})
  }
 }
 return [...groups.values()].sort((a,b)=>a.priority-b.priority||b.rows.length-a.rows.length||a.detail.localeCompare(b.detail))
}
