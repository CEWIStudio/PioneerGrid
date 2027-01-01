import type {Progress} from './account'
import {hasStep,transportStep} from './progress.ts'
import game from './game.json' with {type:'json'}
import type {Node, Edge} from '@xyflow/vue'
export type Machine = Node<{recipe:string,count:number,clock:number,loops:number,purity:number,mk:number,fixed?:boolean,weighted?:boolean,shares?:Shares},'machine'>
export type Link = Edge<{item:string,tier?:number,lanes?:number}>
const fluids=new Set(game.Parts.filter(p=>p.Fluid).map(p=>p.Name))
export function transport(item:string){
 const fluid=fluids.has(item)
 return {fluid,name:fluid?'Leiding':'Transportband',unit:fluid?'m³/min':'st/min',rates:fluid?[300,600]:[60,120,270,480,780,1200]}
}
export function dimension(e:Link,required:number,completed:Progress|number=-1){
 const spec=transport(e.data!.item)
 const manual=!!e.data!.tier
 const allowed=manual?spec.rates:spec.rates.filter((_,i)=>i===0||hasStep(completed,transportStep(spec.fluid,i+1)))
 const lanes=manual?e.data!.lanes||1:Math.max(1,Math.ceil(required/allowed.at(-1)!-1e-9))
 const tier=e.data!.tier||spec.rates.indexOf(allowed.find(v=>v*lanes>=required-1e-6)??allowed.at(-1)!)+1
 const capacity=spec.rates[tier-1]*lanes
 return {...spec,tier,lanes,manual,required,capacity,limited:required>capacity+1e-6}
}
export type Traffic=ReturnType<typeof dimension>&{actual:number}
const num=(s:string)=>s.split('/').map(Number).reduce((a,b)=>a/b)
const tierOf=(code:string)=>Number(code.split('-')[0])
export const machineSteps=new Map(game.Machines.map(m=>[m.Name,m.Tier]))
export const machineTiers=new Map(game.Machines.map(m=>[m.Name,tierOf(m.Tier)]))
export const transportTier=(fluid:boolean,mk:number)=>(fluid?[3,6]:[0,2,4,5,7,9])[mk-1]
export const recipes=game.Recipes.map(r=>{
 const machine=r.Machine==='Miner'?'Miner Mk.1':r.Machine
 const spec=game.Machines.find(m=>m.Name===machine)!
 const mw=-num(r.AveragePower??spec.AveragePower??spec.BasePower??'0')
 const parts=r.Parts.map(p=>({item:p.Part,rate:num(p.Amount)*60/num(r.BatchTime)*(r.Machine==='Miner'?60:1)}))
 const mineral=r.Machine==='Miner'
 const purity=mineral||['Oil Extractor','Resource Well Extractor','Geothermal Generator'].includes(machine)
 return {step:r.Tier,tier:Math.max(tierOf(r.Tier),tierOf(spec.Tier)),name:r.Name,machine,mw,mineral,purity,slots:spec.MaxProductionShards??0,exponent:num(spec.OverclockPowerExponent??'1'),adjustable:!!spec.OverclockPowerExponent||machine==='Resource Well Extractor',alt:r.Alternate,inputs:parts.filter(p=>p.rate<0),outputs:parts.filter(p=>p.rate>0),icon:parts.find(p=>p.rate>0)?.item??machine}
})
export const byName=new Map(recipes.map(r=>[r.name,r]))
// Transport junctions have a 1:1 material balance and no building power.
export type Kind='split'|'merge'
export function kind(n:Machine){return junction(n.data.recipe)}
export function junction(name:string):Kind|undefined{
 if(name.startsWith('@split:'))return 'split'
 if(name.startsWith('@merge:'))return 'merge'
}
for(const {Name:item} of game.Parts)for(const mode of ['split','merge']){
 const name='@'+mode+':'+item
 const machine=transport(item).fluid?'Leidingkruising':mode==='split'?'Splitter':'Merger'
 byName.set(name,{...recipes[0],name,machine,mw:0,mineral:false,purity:false,adjustable:false,slots:0,icon:item,inputs:[{item,rate:-1}],outputs:[{item,rate:1}]})
}
export function icon(name:string){
 const item=name==='Screws'?'Screw':name
 return '/icons/'+encodeURIComponent(item.replaceAll(' ','_'))+'.png?v=2'
}
export const fmt=(n:number)=>n.toLocaleString(typeof document==='undefined'?'nl-NL':document.documentElement.lang||'nl-NL',{maximumFractionDigits:2})
export const factor=(n:Machine)=>n.data.count*n.data.clock/100
export const recipe=(n:Machine)=>byName.get(n.data.recipe)!
type Data=Machine['data']
export const machineName=(d:Data)=>byName.get(d.recipe)!.mineral?'Miner Mk.'+d.mk:byName.get(d.recipe)!.machine
export function boost(d:Data){return 1+d.loops/(byName.get(d.recipe)!.slots||1)}
export const shards=(d:Data)=>Math.max(0,Math.ceil((d.clock-100)/50))
export function amount(d:Data,rate:number){
 const r=byName.get(d.recipe)!
 const multiplier=(r.purity?d.purity:1)*(r.mineral?2**(d.mk-1):1)
 return Math.abs(rate)*d.count*d.clock/100*(rate>0?boost(d)*multiplier:1)
}
export function watts(d:Data){
 const r=byName.get(d.recipe)!
 const base=r.mineral?[5,15,45][d.mk-1]:r.mw
 return base*d.count*(d.clock/100)**r.exponent*boost(d)**2*(r.machine==='Geothermal Generator'?d.purity:1)
}
export function machine(name:string,x:number,y:number,count=1):Machine{
 return {id:crypto.randomUUID(),type:'machine',position:{x,y},data:{recipe:name,count,clock:100,loops:0,purity:1,mk:1}}
}
export function link(source:string,target:string,item:string):Link{
 return {id:crypto.randomUUID(),source,target,type:'transport',sourceHandle:'out-'+item,targetHandle:'in-'+item,data:{item},animated:true,style:{stroke:'#58d5c0',strokeWidth:2.5}}
}
export function example(){
 const nodes=[machine('Iron Ore',0,120,2),machine('Iron Ingot',320,120,4),machine('Iron Plate',840,-30,3),machine('Iron Rod',840,270,2),machine('Screw',1160,270,3)]
 const connect=(i:number,j:number)=>link(nodes[i].id,nodes[j].id,recipe(nodes[i]).outputs[0].item)
 return {nodes,edges:[connect(0,1),connect(1,2),connect(1,3),connect(3,4)]}
}
// Counts on the original nodes are also the weights of branches. Never feed
// rounded build counts back into those weights, or the split drifts on edits.
export function calculateChain(nodes:Machine[],edges:Link[],completed:Progress|number=-1,imports=new Map<string,number>()){
 const caps=new Map<string,number>()
 let plan=calculatePass(nodes,edges,caps,completed,imports)
 const branches=edges.filter(e=>plan.machines.get(e.source)?.data.recipe.startsWith('@split:'))
 // Feed unused material back through nested splitters. Bound repeated passes
 // for networks where different inputs compete for the same resources.
 for(let i=0;i<Math.min(16,branches.length);i++){
  let changed=false
  for(const e of branches){
   const t=plan.traffic.get(e.id)
   const delivered=plan.delivered.get(e.id)??0
   if(t&&delivered-t.actual>1e-6&&t.actual<(caps.get(e.id)??Infinity)-1e-6){
    caps.set(e.id,t.actual)
    changed=true
   }
  }
  if(!changed)break
  plan=calculatePass(nodes,edges,caps,completed,imports)
 }
 return plan
}
function calculatePass(nodes:Machine[],edges:Link[],caps:Map<string,number>,completed:Progress|number,imports:Map<string,number>){
 const byId=new Map(nodes.map(n=>[n.id,n]))
 const pending=new Map(nodes.map(n=>[n.id,0]))
 const outgoing=new Map<string,Link[]>()
 const incoming=new Map(imports),gaps=new Map<string,number>()
 const spare=new Map<string,number>(),usage=new Map<string,number>()
 const machines=new Map<string,Machine>(),automatic=new Set<string>()
 const demand=new Map<string,number>()
 const traffic=new Map<string,Traffic>()
 const offered=new Map<string,number>(),delivered=new Map<string,number>()
 for(const e of edges){
  const n=byId.get(e.target),item=e.data?.item
  if(!n||!item||!byId.has(e.source))continue
  const p=recipe(n).inputs.find(p=>p.item===item)
  if(!p)continue
  pending.set(n.id,pending.get(n.id)!+1)
  const key=e.source+'|'+item
  if(!outgoing.has(key))outgoing.set(key,[])
  outgoing.get(key)!.push(e)
  demand.set(e.id,amount(n.data,p.rate))
 }
 const queue=nodes.filter(n=>!pending.get(n.id))
 const hasInput=new Set(edges.map(e=>e.target))
 for(const node of queue){
  const {id,data}=node,r=recipe(node)
  const unit={...data,count:1}
  const limit=Math.min(...r.inputs.map(p=>(incoming.get(id+'|'+p.item)??0)/amount(unit,p.rate)))
  const auto=hasInput.has(id)&&!data.fixed&&r.machine!=='Space Elevator'
  if(auto)automatic.add(id)
  const count=kind(node)?Math.max(1,limit):auto&&limit>0?Math.min(9999,Math.max(1,Math.ceil(limit-1e-8))):data.count
  const used=Math.min(limit,count)
  machines.set(id,{...node,data:{...data,count}})
  usage.set(id,used/count)
  for(const p of r.inputs){
   const key=id+'|'+p.item
   // A partially used last machine is intentional in automatic mode.
   const wanted=auto&&limit>0?used:count
   const gap=amount(unit,p.rate)*wanted-(incoming.get(key)??0)
   if(gap>1e-6)gaps.set(key,gap)
  }
  for(const p of r.outputs){
   const key=id+'|'+p.item
   const supply=amount(unit,p.rate)*used
   const links=outgoing.get(key)??[]
   const shares=distribute(node,links,supply,byId,demand,caps,completed)
   for(const e of links){
    const target=e.target+'|'+p.item
    const share=shares.get(e.id)!
    const sent=Math.min(share,dimension(e,share,completed).capacity)
    offered.set(e.id,share)
    delivered.set(e.id,sent)
    incoming.set(target,(incoming.get(target)??0)+sent)
    const left=pending.get(e.target)!-1
    pending.set(e.target,left)
    if(!left)queue.push(byId.get(e.target)!)
   }
  }
 }
 // Return excess from capped consumers to the corresponding producer.
 for(const node of [...queue].reverse())for(const p of recipe(node).outputs){
  const key=node.id+'|'+p.item
  const links=outgoing.get(key)??[]
  const supply=amount(machines.get(node.id)!.data,p.rate)*usage.get(node.id)!
  let left=supply
  for(const e of links){
   const target=machines.get(e.target)
   if(!target)continue
   const received=incoming.get(e.target+'|'+p.item)??0
   const input=recipe(target).inputs.find(a=>a.item===p.item)!
   const consumed=amount(target.data,input.rate)*usage.get(e.target)!
   const sent=delivered.get(e.id)??0
   const actual=received>0?sent*Math.min(1,consumed/received):0
   // Only count a bottleneck if the receiving machine can use extra input.
   const otherLimit=Math.min(...recipe(target).inputs.filter(a=>a.item!==p.item).map(a=>
    (incoming.get(target.id+'|'+a.item)??0)/amount({...target.data,count:1},a.rate)))
   const maxUnits=kind(target)?Infinity:Math.min(automatic.has(target.id)?9999:target.data.count,otherLimit)
   const headroom=Math.max(0,maxUnits*amount({...target.data,count:1},input.rate)-received)
   const required=Math.min(offered.get(e.id)??0,actual+headroom)
   traffic.set(e.id,{...dimension(e,required,completed),actual})
   left-=actual
  }
  if(kind(node)&&supply>0){
   usage.set(node.id,Math.max(0,supply-left)/machines.get(node.id)!.data.count)
  }else if(left>1e-6)spare.set(key,left)
 }
 const unresolved=nodes.filter(n=>!machines.has(n.id))
 for(const n of unresolved)machines.set(n.id,n)
 return {machines,automatic,usage,gaps,spare,unresolved,traffic,delivered,offered}
}
// Shares are keyed by physical socket, never by edge order.
export type Shares=Record<number,number>
export function equalShares(ports:number[]):Shares{
 return Object.fromEntries(ports.map(i=>[i,100/ports.length]))
}
export function matchesPorts(shares:Shares,ports:number[]){
 return Object.keys(shares).length===ports.length&&ports.every(i=>Number.isFinite(shares[i])&&shares[i]>=0&&shares[i]<=100)&&
  Math.abs(ports.reduce((sum,i)=>sum+shares[i],0)-100)<1e-6
}
export function changeShare(shares:Shares,port:number,value:number):Shares{
 const next={...shares}
 const others=Object.keys(next).map(Number).filter(i=>i!==port)
 if(!others.length||!Number.isFinite(value))return next
 next[port]=Math.max(0,Math.min(100,Math.round(value*100)/100))
 // Keep the first other output unchanged when possible. The last takes the remainder.
 let rest=100-next[port]
 for(const i of others){
  next[i]=i===others.at(-1)?rest:Math.min(rest,Math.round(next[i]*100)/100)
  rest=Math.max(0,rest-next[i])
 }
 return next
}
export function outlet(e:Link){return Number(e.sourceHandle?.split('|')[1])}
// A regular splitter feeds its branches equally. If a belt or fixed machine
// fills, pass the surplus to the other available branches.
function distribute(node:Machine,links:Link[],supply:number,byId:Map<string,Machine>,demand:Map<string,number>,caps:Map<string,number>,completed:Progress|number){
 const result=new Map<string,number>()
 const manual=node.data.shares
 if(kind(node)==='split'&&manual&&matchesPorts(manual,links.map(outlet))){
  for(const e of links)result.set(e.id,supply*manual[outlet(e)]/100)
  return result
 }
 const equal=kind(node)==='split'&&!node.data.weighted
 const weight=(e:Link)=>equal?1:demand.get(e.id)!
 let open=links,remaining=supply
 while(open.length){
  const total=open.reduce((s,e)=>s+weight(e),0)
  const capped=open.filter(e=>{
   const share=remaining*weight(e)/total
   const capacity=Math.min(caps.get(e.id)??Infinity,byId.get(e.target)!.data.fixed?demand.get(e.id)!:Infinity,dimension(e,share,completed).capacity)
   if(capacity>=share-1e-8)return false
   result.set(e.id,capacity)
   return true
  })
  if(!capped.length||capped.length===open.length){
   for(const e of open)result.set(e.id,remaining*weight(e)/total)
   break
  }
  for(const e of capped)remaining-=result.get(e.id)!
  open=open.filter(e=>!result.has(e.id))
 }
 return result
}
export function powerBudget(plan:ReturnType<typeof calculateChain>){
 const rows=[...plan.machines.values()].filter(n=>!kind(n)).map(n=>{
  const nominal=watts(n.data)
  const running=plan.usage.get(n.id)??0
  // Plan for rated load, but only credit generators for fuel and water delivered.
  const produced=nominal<0?-nominal*running:0
  return {n,nominal,produced,load:Math.max(0,nominal),running}
 })
 const load=rows.reduce((sum,r)=>sum+r.load,0)
 const produced=rows.reduce((sum,r)=>sum+r.produced,0)
 return {rows,load,produced,balance:produced-load}
}
