import {analyze,type Flow,type BeltReport} from './bottlenecks'
import type {MachineRow} from './machines'
import {computed,shallowRef,watch} from 'vue'
import {forecast,rank,rawNeeds,margin,type Snapshot,type Issue} from './advice'
import type {World,VehicleTime} from './account'
import type {Bag,HubStep} from './HubMilestones.vue'
import {demoData} from './demo'
import {useExploration} from './exploration'
import map from './world.json'

type Data=ReturnType<typeof demoData>
export type Reading=Pick<Snapshot,'session'|'at'> & Partial<Pick<Data,'types'|'derailed'>> & {belts?:BeltReport,machines?:MachineRow[],flows?:Flow[],missing:string[],products:Data['products'],grids?:{id:number,used:number,capacity:number,peak:number,trip:boolean}[],issues?:Issue[]}
type Source={world:World,data?:Reading,bags?:Bag[]|null,steps:HubStep[],demo:boolean,offline:boolean,vehicles:VehicleTime[]}
export function useAdvice(read:()=>Source){
 const samples=shallowRef<Snapshot[]>([])
 const {discovered}=useExploration(read().world,()=>!!read().data&&!read().demo&&!!read().world.widgets?.some(w=>w.id==='resources'))
 watch(()=>read().data,d=>{
  if(!d||read().offline||d.missing.includes('Opslag')){samples.value=[];return}
  const last=samples.value.at(-1)
  if(!last||last.session!==d.session||d.at-last.at>30000)samples.value=[]
  samples.value=[...samples.value.filter(p=>p.at>d.at-310000&&p.at<d.at),d]
 })
 return computed(()=>{
  const {data:d,steps,bags,demo,vehicles,offline}=read()
  const products=d?.products??[],missing=d?.missing??[]
  const goals=rank(steps,bags,products,missing)
  const best=goals[0]
  const target=goals.find(g=>g.gap>0&&Number.isFinite(g.gap))
  const needs=target?rawNeeds(target.rows,products,bags??[]):[]
  const home=bags?.find(b=>b.location)?.location
  const nearby=needs.map(n=>{
   const layer=map.layers.find(l=>l.name===n.name)
   const points=home?layer?.points.filter(p=>demo||discovered(p)).map(p=>({...p,meters:Math.hypot(p.x-home.x,p.y-home.y)/100})).sort((a,b)=>a.meters-b.meters):[]
   return {...n,point:points?.[0]}
  })
  const nets=(d?.grids??[]).map(g=>({...g,free:margin(g)})).sort((a,b)=>a.free-b.free)
  const first=demo&&d?demoData(d.at-300000):samples.value[0]
  const stocks=d&&first?forecast(first,d):[]
  const issues=demo?(d?.types??[]).filter(t=>t.active<t.count).map(t=>({type:t.name,count:t.count-t.active,reason:'Controleer stroom en uitvoer',detail:''})):d?.issues??[]
  const efficiency=products.filter(p=>p.max>0).map(p=>({...p,pct:p.made*100/p.max})).sort((a,b)=>a.pct-b.pct)
  const alerts:{title:string,detail:string}[]=[]
  for(const g of nets)if(g.trip||g.free<=.1*g.capacity)alerts.push({title:g.trip?'Zekering uitgevallen':g.free<0?'Piek boven capaciteit':'Weinig reserve',detail:'#'+g.id+' · '+Math.round(g.free*10)/10+' MW'})
  if(d?.derailed)alerts.push({title:'Ontspoorde treinen',detail:String(d.derailed)})
  for(const s of stocks)if(s.empty<=15)alerts.push({title:'Bijna leeg',detail:s.name+' · ≈ '+Math.ceil(s.empty)+' min'})
  for(const i of issues)if(i.reason!=='Gepauzeerd')alerts.push({title:i.reason,detail:i.count+' × '+i.type+' '+i.detail})
  if(!missing.some(k=>k==='Winning'||k==='Productie'))for(const p of products)if(p.used>p.made+.01)alerts.push({title:'Tekort',detail:p.name})
  const partial=missing.includes('Winning')||missing.includes('Productie')
  const flows=d?.flows??[]
  const findings=analyze(d?.machines??[],flows,partial,d?.belts)
  return {findings,partial,d,offline,bags,goals,best,target,nearby,home,issues,efficiency,alerts,nets,stocks,minutes:d&&first?(d.at-first.at)/60000:0,vehicles,demo}
 })
}
export type Advice=ReturnType<typeof useAdvice>['value']
