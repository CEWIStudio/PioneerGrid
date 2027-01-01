<script setup lang="ts">
import {tr} from "./i18n"
import Brand from "./Brand.vue"
import {computed,ref,watch,nextTick,onMounted,onUnmounted} from 'vue'
import {VueFlow,Background,Controls,MiniMap,Handle,Position,setupVueFlow,type ConnectEndEvent,type Connection,type Edge} from '@xyflow/vue'
import {Factory,Search,Plus,Download,Upload,Trash2,Copy,Boxes,Zap,TriangleAlert,Check,RotateCcw,FilePlus2,Waypoints,MapPinned,X,LayoutGrid,Undo2,ChevronRight} from '@lucide/vue'
import {arrange,cardWidth,cardHeight} from './layout'
import {coalStation,expansionAdvice} from './coal'
import WaterAdvice from './WaterAdvice.vue'
import TransportEdge from "./TransportEdge.vue"
import {movePort,insert,simplify,upgrade,portNumber,portItem} from "./junctions"
import {requirement,canClock,canBoost,fromResearch} from './unlocks'
import ProgressPage from './ProgressPage.vue'
import {hasStep,stepName,summary,transportStep} from './progress'
import {machineSteps,machineTiers,transportTier,equalShares,changeShare,matchesPorts,outlet,powerBudget,kind,junction,transport,dimension,byName,recipes,icon,recipe,machine,link,example,calculateChain,fmt,watts,amount,boost,shards,machineName,type Machine,type Link} from './model'
import {network,parse} from "./network"
const flow=setupVueFlow<Machine,Link>()
const props=defineProps<{role?:string,worldName:string,progress:import('./account').Progress,status:string,raw:string,error:string,routes:import('./account').Route[],sites:import('./account').Entry[],active:string}>()
const emit=defineEmits<{'switch-site':[id:string],save:[raw:string],create:[raw:string],remove:[],overview:[],map:[]}>()
const demo=example()
const initial=upgrade(demo.nodes,demo.edges)
const nodes=ref<Machine[]>(initial.nodes), edges=ref<Link[]>(initial.edges)
const name=ref(tr('IJzerproductie')),query=ref(''),filter=ref(''),msg=ref(''),file=ref<HTMLInputElement>()
const bounds=computed(()=>nodes.value.map(n=>({
 x:n.position.x,y:n.position.y,w:n.measured?.width??(kind(n)?94:cardWidth),h:cardHeight(n),margin:kind(n)?15:8
})))
const grid=computed(()=>props.routes.length?network(props.sites,props.routes,props.progress,props.active,{nodes:nodes.value,edges:edges.value}):undefined)
const routedProducts=computed(()=>new Set(props.routes.filter(r=>r.source===props.active).map(r=>r.item)))
const shipments=computed(()=>grid.value?.sites.get(props.active)?.exports)
const deliveries=computed(()=>grid.value?.sites.get(props.active)?.deliveries)
function siteName(id:string){return props.sites.find(f=>f.id===id)?.name||tr('Naamloos')}
const plan=computed(()=>grid.value?.sites.get(props.active)?.plan??calculateChain(nodes.value,edges.value,props.progress))
const planned=computed(()=>Array.from(plan.value.machines.values()))
const selectedLink=computed(()=>edges.value.find(e=>e.selected))
const info=computed(()=>{
 const e=selectedLink.value
 if(!e)return
 const traffic=plan.value.traffic.get(e.id)
 const spec=transport(e.data!.item)
 const auto=dimension({...e,data:{item:e.data!.item}},traffic?.required??0,props.progress)
 return {...spec,traffic,auto,item:e.data!.item,tier:e.data!.tier||0,lanes:e.data!.lanes||1}
})
const limited=computed(()=>[...plan.value.traffic.values()].filter(t=>t.limited).length)
function setTransport(tier:number,lanes=1){
 const id=selectedLink.value?.id
 if(!id||!Number.isInteger(lanes)||lanes<1||lanes>9999)return
 edges.value=edges.value.map(e=>e.id===id?{...e,data:{item:e.data!.item,tier,lanes}}:e)
}
function closeLink(){edges.value=edges.value.map(e=>({...e,selected:false}))}
const selected=computed(()=>planned.value.find(n=>n.selected))
function materialRate(n:Machine,item:string){
 const r=recipe(n)
 const part=[...r.inputs,...r.outputs].find(a=>a.item===item)
 return part?amount(n.data,part.rate):0
}
function throughput(id:string,rate:number){
 const n=plan.value.machines.get(id)
 return n?amount(n.data,rate)*(plan.value.usage.get(id)??1):0
}
function fixed(n:Machine){
 const auto=plan.value.automatic.has(n.id)
 update(n,auto?{fixed:true,count:n.data.count}:{fixed:false})
}
const library=recipes.map(r=>({...r,mk:1}))
const category=(r:Choice)=>r.mineral?'Miner':r.machine
const progressDialog=ref<HTMLDialogElement>()
const tracking=ref(false)
async function showProgress(){
 tracking.value=true
 await nextTick()
 progressDialog.value?.showModal()
}
const progress=computed(()=>props.progress)
const unlocked=(id:string)=>hasStep(progress.value,id)
const canMine=(mk:number)=>unlocked(machineSteps.get('Miner Mk.'+mk)!)
const waterTier=computed(()=>!unlocked('3-1')?0:unlocked('6-4')?6:3)
const requiredTier=(r:Choice)=>Math.max(r.tier,machineTiers.get(r.machine)??0)
function available(r:Choice){
 return !requirement(progress.value,r,machineSteps.get(r.machine)!)
}
const accessible=computed(()=>library.filter(available))
const unavailable=computed(()=>{
 const missing=new Set<string>()
 if(progress.value.tier<0)return []
 for(const n of nodes.value){
  if(kind(n)){
   if(!unlocked(transport(recipe(n).icon).fluid?'3-1':'1-2'))missing.add(recipe(n).machine)
   continue
  }
  const r=library.find(r=>r.name===n.data.recipe)
  if(r?.mineral&&!canMine(n.data.mk))missing.add('Miner Mk.'+n.data.mk+' · '+stepName(machineSteps.get('Miner Mk.'+n.data.mk)!))
  if(r&&!available(r))missing.add(r.name+' · '+requirement(progress.value,r,machineSteps.get(r.machine)!,tr))
  if(n.data.clock!==100&&!canClock(progress.value))missing.add('Power Slugs · Overclock Production')
  if(n.data.loops&&!canBoost(progress.value))missing.add('Alien Technology · Production Amplifier')
 }
 for(const t of plan.value.traffic.values()){
  const tier=transportTier(t.fluid,t.tier)
  if(!unlocked(transportStep(t.fluid,t.tier)))missing.add(tr(t.name)+' Mk.'+t.tier+tr(' · Tier ')+tier)
 }
 return [...missing]
})
watch(progress,p=>{

 if(!accessible.value.some(r=>category(r)===filter.value))filter.value=''
 if(!canMine(stationMk.value))stationMk.value=1
},{deep:true})
const filtered=computed(()=>accessible.value.filter(r=>(!filter.value||category(r)===filter.value)&&[r.name,r.machine,...r.outputs.map(p=>p.item)].join(' ').toLowerCase().replace(/[. ]/g,'').includes(query.value.toLowerCase().replace(/[. ]/g,''))))
const gaps=computed(()=>plan.value.gaps)
const total=computed(()=>planned.value.filter(n=>!kind(n)).reduce((sum,n)=>sum+n.data.count,0))
const power=computed(()=>powerBudget(plan.value))
function balanceLabel(value:number){
 if(Math.abs(value)<1e-6)return tr('0 MW in balans')
 return fmt(Math.abs(value))+' MW '+tr(value<0?'tekort':'over')
}
const report=ref<HTMLDialogElement>()
type Report='Machines'|'Stroom'|'Verbindingen'|'Materialen'
const tab=ref<Report>()
const allSites=computed(()=>props.sites.map(f=>{
 if(f.id===props.active)return {id:f.id,name:name.value,balance:power.value.balance}
 try{
  const site=grid.value?.sites.get(f.id)
  if(site)return {id:f.id,name:f.name,balance:powerBudget(site.plan).balance}
  const graph=parse(f.raw)
  return {id:f.id,name:f.name,balance:powerBudget(calculateChain(graph.nodes,graph.edges,props.progress)).balance}
 }catch{return {id:f.id,name:f.name,balance:null}}
}))
const combined=computed(()=>allSites.value.reduce((sum,f)=>sum+(f.balance??0),0))
const gridKnown=computed(()=>allSites.value.every(f=>f.balance!==null))
const gridBalance=computed(()=>gridKnown.value?combined.value:power.value.balance)
const stationMk=ref(1),stationPurity=ref(1),scope=ref('grid')
const targetBalance=computed(()=>scope.value==='local'?power.value.balance:gridBalance.value)
const proposal=computed(()=>coalStation(-targetBalance.value,stationMk.value,stationPurity.value,undefined,props.progress))
const advice=computed(()=>{
 if(tab.value!=='Stroom'||targetBalance.value>=-1e-6)return []
 return props.sites.flatMap(f=>{
  if(scope.value==='local'&&f.id!==props.active)return []
  try{
   const graph=f.id===props.active?{nodes:nodes.value,edges:edges.value}:parse(f.raw)
   const result=expansionAdvice(graph.nodes,graph.edges,-targetBalance.value,props.progress)
   return result?[{...result,id:f.id,name:f.name}]:[]
  }catch{return []}
 })
})
function createStation(){
 const p=proposal.value
 if(!p||props.error)return
 const used=new Set(props.sites.map(f=>f.name))
 let i=1
 while(used.has('Kolencentrale '+i))i++
 const raw=serializeGraph('Kolencentrale '+i,p.nodes,p.edges)
 report.value?.close()
 emit('create',raw)
}
const buildingList=computed(()=>power.value.rows.slice().sort((a,b)=>machineName(a.n.data).localeCompare(machineName(b.n.data))))
const byPower=computed(()=>power.value.rows.slice().sort((a,b)=>Math.abs(b.nominal)-Math.abs(a.nominal)))
const missing=computed(()=>[...gaps.value].map(([key,value])=>{
 const [id,item]=key.split('|')
 return {id,item,value}
}))
function showReport(section:Report){
 scope.value=gridKnown.value?'grid':'local'
 tab.value=section
 nextTick(()=>report.value?.showModal())
}
function sitePower(id:string){
 report.value?.close()
 if(id!==props.active)emit('switch-site',id)
}
function jump(id:string,isEdge=false){
 report.value?.close()
 const e=isEdge?edges.value.find(a=>a.id===id):undefined
 const a=nodes.value.find(n=>n.id===(e?.source??id))
 if(!a)return
 const b=nodes.value.find(n=>n.id===e?.target)??a
 nodes.value=nodes.value.map(n=>({...n,selected:!isEdge&&n.id===id}))
 edges.value=edges.value.map(l=>({...l,selected:isEdge&&l.id===id}))
 const x=(a.position.x+b.position.x)/2+cardWidth/2
 const y=(a.position.y+b.position.y+cardHeight(a)/2+cardHeight(b)/2)/2
 flow.setCenter(x+Math.min(150,(canvas.value?.clientWidth??0)/5),y,{zoom:1,duration:200})
}
function generatorList(){
 report.value?.close()
 filter.value='';query.value='Generator'
 nextTick(()=>document.querySelector('.library input')?.scrollIntoView({block:'nearest'}))
}
function nodeTitle(id:string){
 const n=plan.value.machines.get(id)
 return n?(kind(n)?tr(recipe(n).machine):n.data.recipe):''
}
function valid(c:Connection|Edge){
 if(!c.sourceHandle||!c.targetHandle||c.source===c.target||portItem(c.sourceHandle)!==portItem(c.targetHandle))return false
 return !edges.value.some(e=>{
  if('id' in c&&e.id===c.id)return false
  if(portNumber(c.sourceHandle)&&e.source===c.source&&e.sourceHandle===c.sourceHandle)return true
  if(portNumber(c.targetHandle)&&e.target===c.target&&e.targetHandle===c.targetHandle)return true
  return e.source===c.source&&e.target===c.target&&e.data?.item===portItem(c.sourceHandle)
 })
}
function junctionPorts(name:string,id:string){
 const split=junction(name)==='split'
 const item=byName.get(name)!.icon
 return [0,1,2,3].map(i=>{
  const out=i===0?!split:split
  const handle=(out?'out-':'in-')+item+(i?'|'+i:'')
  const position=i===1?Position.Top:i===3?Position.Bottom:out?Position.Right:Position.Left
  const edge=edges.value.find(e=>out?e.source===id&&e.sourceHandle===handle:e.target===id&&e.targetHandle===handle)
  const label=tr(out?'Uitgang':'Ingang')+(i?' '+i:'')
  return {i,handle,position,out,edge,label}
 })
}
const outlets=computed(()=>{
 const n=selected.value
 return n&&kind(n)==='split'?junctionPorts(n.data.recipe,n.id).filter(p=>p.out&&p.edge):[]
})
function splitMode(n:Machine,event:Event){
 const mode=(event.target as HTMLSelectElement).value
 update(n,{weighted:mode==='weighted',shares:mode==='manual'?equalShares(outlets.value.map(p=>p.i)):undefined})
}
function adjust(n:Machine,port:number,event:Event){
 const input=event.target as HTMLInputElement
 const shares=changeShare(n.data.shares!,port,input.valueAsNumber)
 update(n,{shares})
 if(input.type==='number')input.value=String(+shares[port].toFixed(2))
}
function switchPort(e:Link,out:boolean,event:Event){
 relocate(e.id,out,Number((event.target as HTMLSelectElement).value))
}
function relocate(id:string,out:boolean,slot:number){
 const result=movePort(nodes.value,edges.value,id,out,slot)
 nodes.value=result.nodes
 edges.value=result.edges
}
const rewire=ref<{id:string,node:string,out:boolean,x:number,y:number,slot:number,swap:boolean,position?:Position}>()
let cancelDrag:(()=>void)|undefined
function grabLine(start:PointerEvent){
 if(!start.isPrimary||start.button!==0||cancelDrag)return
 const target=start.target as Element
 const socket=target.closest('[data-slot]')
 const id=socket?.getAttribute('data-belt')??target.closest('.vue-flow__edge')?.getAttribute('data-id')
 if(!id)return
 const edge=edges.value.find(e=>e.id===id)
 if(!edge)return
 // A splitter can feed a merger directly. Grab whichever end is closer.
 const sockets=Array.from(canvas.value!.querySelectorAll<HTMLElement>('[data-slot]'))
 function distance(el:HTMLElement,event:PointerEvent){
  const r=el.getBoundingClientRect()
  return Math.hypot(event.clientX-r.left-r.width/2,event.clientY-r.top-r.height/2)
 }
 const origin=sockets.filter(el=>el.dataset.belt===id).sort((a,b)=>distance(a,start)-distance(b,start))[0]
 if(!origin)return
 start.preventDefault()
 if(socket)start.stopPropagation()
 const out=origin.classList.contains('source')
 const node=out?edge.source:edge.target
 const ports=sockets.filter(el=>el.parentElement===origin.parentElement)
 const controller=new AbortController()
 const opts={capture:true,signal:controller.signal}
 cancelDrag=()=>{
  controller.abort()
  rewire.value=undefined
  cancelDrag=undefined
 }
 function preview(event:PointerEvent){
  if(event.pointerId!==start.pointerId)return
  if(!rewire.value&&Math.hypot(event.clientX-start.clientX,event.clientY-start.clientY)<4)return
  const near=ports.slice().sort((a,b)=>distance(a,event)-distance(b,event))[0]
  const hit=near!==origin&&distance(near,event)<=Math.max(14,near.getBoundingClientRect().width*.7)
  const slot=hit?Number(near.dataset.slot):0
  const rect=near.getBoundingClientRect()
  const point=flow.screenToFlowPosition(hit?{x:rect.left+rect.width/2,y:rect.top+rect.height/2}:{x:event.clientX,y:event.clientY})
  const position=!hit?undefined:slot===1?Position.Top:slot===3?Position.Bottom:out?Position.Right:Position.Left
  rewire.value={id:edge!.id,node,out,...point,slot,swap:hit&&!!near.dataset.belt,position}
 }
 window.addEventListener('pointermove',preview,opts)
 window.addEventListener('pointerup',event=>{
  if(event.pointerId!==start.pointerId)return
  preview(event)
  const drag=rewire.value
  cancelDrag?.()
  if(!drag)return
  if(drag.slot)relocate(drag.id,out,drag.slot)
  const suppress=(e:MouseEvent)=>e.stopImmediatePropagation()
  window.addEventListener('click',suppress,{once:true,capture:true})
  setTimeout(()=>window.removeEventListener('click',suppress,true),0)
 },opts)
 window.addEventListener('pointercancel',()=>cancelDrag?.(),opts)
 window.addEventListener('blur',()=>cancelDrag?.(),opts)
 window.addEventListener('keydown',e=>{if(e.key==='Escape')cancelDrag?.()},opts)
}
onUnmounted(()=>cancelDrag?.())
function portOptions(e:Link,out:boolean){
 const side=out?'source':'target',key=out?'sourceHandle':'targetHandle'
 return [1,2,3].map(i=>{
  const hit=edges.value.find(a=>a[side]===e[side]&&portNumber(a[key])===i)
  const direction=i===1?'boven':i===3?'onder':out?'rechts':'links'
  return {i,label:i+' · '+tr(direction)+(!hit?tr(' · vrij'):hit.id===e.id?'':tr(' · wissel met ')+nodeTitle(out?hit.target:hit.source))}
 })
}
function attach(e:Link){
 const graph=insert(nodes.value,edges.value,e)
 nodes.value=graph.nodes
 edges.value=graph.edges
}
watch([()=>nodes.value.length,()=>edges.value.length],()=>{
 for(const n of nodes.value){
  if(n.data.shares&&!matchesPorts(n.data.shares,edges.value.filter(e=>e.source===n.id).map(outlet)))update(n,{shares:undefined})
 }
 const graph=simplify(nodes.value,edges.value)
 if(graph.nodes.length!==nodes.value.length){
  nodes.value=graph.nodes
  edges.value=graph.edges
 }
})
function connect(c:Connection){
 if(valid(c))attach({...link(c.source,c.target,portItem(c.sourceHandle)!),sourceHandle:c.sourceHandle,targetHandle:c.targetHandle})
}
type Choice=typeof library[number]
const picker=ref<{x:number,y:number,id:string,item:string,handle:string,out:boolean,rate:number,remaining:number}>()
const search=ref(''),searchBox=ref<HTMLInputElement>()
const options=computed(()=>{
 const p=picker.value
 if(!p)return []
 return accessible.value.filter(r=>(p.out?r.inputs:r.outputs).some(a=>a.item===p.item)&&
  [r.name,r.machine,...r.outputs.map(a=>a.item)].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
 .sort((a,b)=>Number(!!a.alt)-Number(!!b.alt))
})
function connectEnd({event,connectionState:c}:ConnectEndEvent<Machine>){
 if(c.isValid||c.toHandle||!c.fromHandle?.id||!c.fromNode)return
 const mouse='changedTouches' in event?event.changedTouches[0]:event
 if(!mouse)return
 const x=mouse.clientX,y=mouse.clientY
 if(!document.elementFromPoint(x,y)?.closest('.vue-flow__pane')||document.elementFromPoint(x,y)?.closest('.vue-flow__node'))return
 const n=nodes.value.find(n=>n.id===c.fromNode?.id)
 if(!n)return
 const out=c.fromHandle.type==='source',item=portItem(c.fromHandle.id)!
 const part=(out?recipe(n).outputs:recipe(n).inputs).find(a=>a.item===item)
 if(!part)return
 search.value=''
 const rate=out?throughput(n.id,part.rate):amount(plan.value.machines.get(n.id)!.data,part.rate)
 let remaining=gaps.value.get(n.id+'|'+item)??0
 if(out)remaining=plan.value.spare.get(n.id+'|'+item)??0
 picker.value={x,y,id:n.id,item,handle:c.fromHandle.id,out,rate,remaining:Math.max(0,remaining)}
 nextTick(()=>searchBox.value?.focus())
}
function suggestion(r:Choice){
 const p=picker.value!
 const part=(p.out?r.inputs:r.outputs).find(a=>a.item===p.item)!
 const rate=Math.abs(part.rate)*(r.mineral?2**(r.mk-1):1)
 return Math.min(9999,Math.max(1,Math.ceil((p.remaining||p.rate)/rate-1e-8)))
}
function choose(r:Choice){
 const p=picker.value
 if(!p||!nodes.value.some(n=>n.id===p.id))return
 const point=flow.screenToFlowPosition({x:p.x,y:p.y})
 const n=machine(r.name,point.x-(p.out?0:cardWidth),point.y-65,suggestion(r))
 n.data.mk=r.mk
 const anchor=nodes.value.find(a=>a.id===p.id)!
 if(edges.value.some(e=>(p.out?e.source:e.target)===p.id&&e.data?.item===p.item)){
  const offset=kind(anchor)?290:470
  n.position.x=p.out?Math.max(n.position.x,anchor.position.x+offset):Math.min(n.position.x,anchor.position.x-offset)
 }
 const height=cardHeight
 const overlaps=()=>nodes.value.find(a=>a.position.x<n.position.x+cardWidth+18&&a.position.x+(kind(a)?112:cardWidth+18)>n.position.x&&a.position.y<n.position.y+height(n)&&a.position.y+height(a)>n.position.y)
 for(let hit=overlaps();hit;hit=overlaps())n.position.y=hit.position.y+height(hit)+10
 const e=p.out?link(p.id,n.id,p.item):link(n.id,p.id,p.item)
 e[p.out?'sourceHandle':'targetHandle']=p.handle
 picker.value=undefined
 nodes.value=[...nodes.value.map(a=>({...a,selected:false})),n]
 attach(e)
}
function add(r:string,mk=1,event?:DragEvent){
 if(!accessible.value.some(a=>a.name===r&&a.mk===mk))return
 const rect=document.querySelector('main')!.getBoundingClientRect()
 const p=flow.screenToFlowPosition({x:event?.clientX??rect.left+rect.width/2,y:event?.clientY??rect.top+rect.height/2})
 p.x-=102;p.y-=65
 if(!event)while(nodes.value.some(n=>Math.abs(n.position.x-p.x)<250&&Math.abs(n.position.y-p.y)<195))p.y+=210
 const n=machine(r,p.x,p.y)
 n.data.mk=mk;n.selected=true;nodes.value=[...nodes.value.map(a=>({...a,selected:false})),n]
 if(!event&&!autoFit.value)flow.setCenter(p.x+102,p.y+65,{zoom:1,duration:280})
}
function drop(e:DragEvent){
 const [r,mk]=e.dataTransfer?.getData('text/plain').split('|')??[]
 if(r&&byName.has(r)&&[1,2,3].includes(+mk))add(r,+mk,e)
}
function duplicate(n:Machine){
 const copy=machine(n.data.recipe,n.position.x+30,n.position.y+200,n.data.count)
 copy.data={...n.data};copy.selected=true;nodes.value=[...nodes.value.map(a=>({...a,selected:false})),copy]
 if(!autoFit.value)flow.setCenter(copy.position.x+110,copy.position.y+90,{zoom:1,duration:250})
}
function update(n:Machine,patch:Partial<Machine['data']>){
 nodes.value=nodes.value.map(a=>a.id===n.id?{...a,data:{...a.data,...patch}}:a)
}
function change(n:Machine,k:'clock'|'count',e:Event){
 const input=e.target as HTMLInputElement
 if(input.value&&input.validity.valid)update(n,k==='count'?{count:Number(input.value),fixed:true}:{clock:Number(input.value)})
 else input.value=String(n.data[k])
}
function serialize(){return serializeGraph(name.value,nodes.value,edges.value)}
function serializeGraph(title:string,graphNodes:Machine[],graphEdges:Link[]){
 return JSON.stringify({version:1,name:title,nodes:graphNodes.map(({id,data,position})=>({id,data,position})),edges:graphEdges.map(e=>({source:e.source,target:e.target,item:e.data!.item,tier:e.data!.tier,lanes:e.data!.lanes,outPort:portNumber(e.sourceHandle),inPort:portNumber(e.targetHandle)}))})
}
if(props.raw){
 const project=parse(props.raw)
 nodes.value=project.nodes;edges.value=project.edges;name.value=project.name
}
const fitInitially=nodes.value.length>0
const canvas=ref<HTMLElement>()
const autoFit=ref(true)
try{autoFit.value=localStorage.getItem('pioneergrid.autoFit')!=='off'}catch{}
let timer:number|undefined
function centerGraph(){
 const el=canvas.value
 if(!el||!nodes.value.length)return
 const bounds=nodes.value.map(n=>({...n.position,w:n.measured?.width??(kind(n)?94:cardWidth),h:cardHeight(n)}))
 const left=Math.min(...bounds.map(b=>b.x)),right=Math.max(...bounds.map(b=>b.x+b.w))
 const top=Math.min(...bounds.map(b=>b.y)),bottom=Math.max(...bounds.map(b=>b.y+b.h))
 const zoom=Math.min(1.22,(el.clientWidth-64)/(right-left),(el.clientHeight-80)/(bottom-top))
 flow.setCenter((left+right)/2,(top+bottom)/2,{zoom:Math.max(.05,zoom),duration:190})
}
function fitCanvas(onlyIfClipped=false){
 window.clearTimeout(timer)
 if(!autoFit.value||!nodes.value.length)return
 // Let Vue Flow finish measuring newly mounted handles and cards.
 timer=window.setTimeout(()=>{
  const el=canvas.value
  if(!el||!autoFit.value||!nodes.value.length)return
  const area=el.getBoundingClientRect()
  if(onlyIfClipped||nodes.value.length===1){
   const clipped=Array.from(el.querySelectorAll('.vue-flow__node')).some(card=>{
    const b=card.getBoundingClientRect()
    return b.left<area.left+14||b.top<area.top+14||b.right>area.right-14||b.bottom>area.bottom-14
   })
   if(!clipped)return
  }
  centerGraph()
 },65)
}
const previous=ref<Map<string,Machine['position']>>()
function tidy(undo=false){
 const saved=previous.value
 if(undo&&saved){
  nodes.value=nodes.value.map(n=>({...n,position:saved.get(n.id)??n.position}))
  previous.value=undefined
 }else{
  previous.value=new Map(nodes.value.map(n=>[n.id,{...n.position}]))
  nodes.value=arrange(nodes.value,edges.value)
 }
 closeLink()
 window.clearTimeout(timer)
 nextTick(centerGraph)
}
watch(()=>nodes.value.map(n=>n.id).join(','),()=>previous.value=undefined)
const resize=new ResizeObserver(()=>fitCanvas())
onMounted(()=>{if(canvas.value)resize.observe(canvas.value)})
onUnmounted(()=>{resize.disconnect();window.clearTimeout(timer)})
watch([()=>nodes.value.length,()=>edges.value.length],()=>fitCanvas(),{flush:'post'})
watch(autoFit,value=>{
 try{localStorage.setItem('pioneergrid.autoFit',value?'on':'off')}catch{}
 fitCanvas()
})
watch(serialize,value=>emit('save',value),{immediate:!props.raw})
function download(){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([serialize()],{type:'application/json'}));a.download=(name.value||tr('Fabriek'))+'.factory.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function reset(demo:boolean){
 emit('create',demo?'':JSON.stringify({version:1,name:tr('Nieuwe fabriek'),nodes:[],edges:[]}))
}
function cloneFactory(){
 const doc=JSON.parse(serialize());doc.name=(name.value||tr('Fabriek'))+tr(' (kopie)')
 emit('create',JSON.stringify(doc))
}
async function load(){
 const f=file.value!.files?.[0];file.value!.value=''
 if(!f)return
 try{const raw=await f.text();parse(raw);emit('create',raw)}catch{msg.value='Kies een geldig .factory.json-bestand.'}
}
const ports=(r:string)=>[...byName.get(r)!.inputs,...byName.get(r)!.outputs]
</script>
<template>
<header>
 <Brand/><slot name="mode"/>
 <input :readonly="role==='viewer'" class="title" v-model="name" :aria-label="tr('Projectnaam')" maxlength="70">
 <small class="status"><Check v-if="!msg&&!error" :size="15"/>{{tr(error||msg||status)}}</small>
 <button @click="emit('map')"><MapPinned/>{{tr('Wereldkaart')}}</button>
 <button v-if="role!=='viewer'" @click="reset(false)"><FilePlus2/>{{tr('Nieuw')}}</button>
 <button v-if="role!=='viewer'" @click="file?.click()"><Upload/>{{tr('Openen')}}</button><input ref="file" type="file" hidden accept=".json" @change="load">
 <button class="accent" @click="download"><Download/>{{tr('Exporteren')}}</button>
<slot name="profile"/></header>
<div class="layout">
<aside>
 <div class="factories">
 <slot/>
 <button class="transfer" v-for="r in routes.filter(r=>r.target===active||r.source===active)" :key="r.id" @click="emit('overview')">{{r.target===active?tr('In'):tr('Uit')}} · {{r.item}} · {{fmt(grid?.rates.get(r.id)??0)}} {{tr(transport(r.item).unit)}}</button>
 <div v-if="role!=='viewer'" class="actions">
 <button :title="tr('Fabriek dupliceren')" @click="cloneFactory"><Copy/>{{tr('Dupliceren')}}</button>
 <button v-if="role!=='editor'" :aria-label="tr('Fabriek verwijderen')" @click="emit('remove')"><Trash2/></button>
 </div>
 </div>
 <div class="library">
 <button :disabled="role==='editor'||role==='viewer'" class="progress-open" @click="showProgress"><span>{{tr('Voortgang')}}</span><b>{{summary(progress,tr)}}</b><TriangleAlert v-if="unavailable.length" class="warn"/></button>
 <small v-if="role==='viewer'">{{tr('Alleen bekijken · Kies Privé bouwen in je profiel voor een eigen plan.')}}</small>
 <h2>{{tr('Recepten')}} <small>{{filtered.length}}</small></h2>
 <div class="search"><Search/><input :placeholder="tr('Zoek product of recept')" v-model="query" type="search"></div>
 <select v-model="filter" :aria-label="tr('Machinefilter')"><option value="">{{tr('Alle machines')}}</option><option v-for="m in [...new Set(accessible.map(category))].sort()" :key="m">{{m}}</option></select>
 </div>
 <div class="list" :inert="role==='viewer'">
 <button v-for="r in filtered" :key="r.name+r.mk" draggable="true" @dragstart="$event.dataTransfer?.setData('text/plain',r.name+'|'+r.mk)" @click="add(r.name,r.mk)">
 <img :src="icon(r.icon)" alt=""><span>{{r.name}}<small>{{category(r)}}{{r.alt?' · Alt.':''}}{{progress.tier>=0?' · '+(fromResearch(r.name)?.group??'T'+requiredTier(r)):''}}</small></span><Plus/></button>
 <p v-if="!filtered.length">{{tr('Geen recepten gevonden.')}}</p>
 </div>
 <button v-if="role!=='viewer'" class="demo" @click="reset(true)"><RotateCcw/>{{tr('Voorbeeld laden')}}</button>
</aside>
<section>
 <div class="metrics dashboard" :inert="role==='viewer'">
 <button @click="showReport('Machines')"><Boxes/>{{total}} {{tr(total===1?'machine':'machines')}}</button>
 <button @click="showReport('Stroom')" :class="gridBalance< -1e-6?'deficit':'ok'"><Zap/>{{sites.length>1&&gridKnown?tr('Net · '):''}}{{balanceLabel(gridBalance)}}</button>
 <button @click="showReport('Verbindingen')"><Waypoints/>{{edges.length}} {{tr(edges.length===1?'verbinding':'verbindingen')}}</button>
 <button v-if="limited" class="warn" @click="showReport('Verbindingen')"><TriangleAlert/>{{limited}} {{tr(limited===1?'transportknelpunt':'transportknelpunten')}}</button>
 <button :class="gaps.size?'warn':'ok'" @click="showReport('Materialen')"><TriangleAlert v-if="gaps.size"/><Check v-else/>{{gaps.size?gaps.size+tr(gaps.size===1?' materiaaltekort':' materiaaltekorten'):tr('Materialen op peil')}}</button>
 </div>
 <dialog v-if="tracking" @close="tracking=false" class="progress-panel" ref="progressDialog" @keydown.stop>
  <ProgressPage :progress="progress" :world="worldName" :factory="name" :missing="unavailable" :count="accessible.length" :total="library.length" :status="error||status" @close="progressDialog?.close()"/>
 </dialog>
 <dialog @close="tab=undefined" ref="report" class="report" @click.self="report?.close()" @keydown.stop>
 <div v-if="tab" class="sheet">
 <div class="rowtitle"><div><strong>{{tr(tab)}}</strong><small>{{name}}</small></div><button :aria-label="tr('Overzicht sluiten')" @click="report?.close()"><X/></button></div>
 <template v-if="tab==='Stroom'">
 <div class="budget"><div>{{tr('Verbruik')}}<big>{{fmt(power.load)}} MW</big></div><div>{{tr('Opwekking')}}<big>{{fmt(power.produced)}} MW</big></div><div :class="power.balance<0?'deficit':'ok'">{{tr('Saldo')}}<big>{{balanceLabel(power.balance)}}</big></div></div>
 <small>{{tr('Verbruik bij volle belasting. Opwekking op basis van de aangevoerde brandstof en het water. Netbonussen en opstartvermogen zijn niet meegerekend.')}}</small>
 <div v-if="gridBalance< -1e-6||power.balance< -1e-6" class="coal-plan">
 <div class="rowtitle"><img :src="icon('Coal-Powered Generator')" alt=""><strong>{{tr('Kolencentrale')}}</strong>
 <select v-if="sites.length>1&&gridKnown" :aria-label="tr('Stroomnet')" v-model="scope"><option value="grid">{{tr('Alle fabrieken')}}</option><option value="local">{{tr('Alleen deze fabriek')}}</option></select></div>
 <small v-if="scope==='grid'&&sites.length>1">{{tr('Gedeeld net ·')}} {{balanceLabel(targetBalance)}} {{tr('inclusief alle opgeslagen fabrieken en kopieën.')}}</small>
 <small v-if="targetBalance>=-1e-6" class="ok">{{tr('Er is geen extra centrale nodig voor deze selectie.')}}</small>
 <template v-else-if="advice.length">
 <small class="ok">{{tr('Alleen advies · Je fabrieken blijven ongewijzigd.')}}</small>
 <small v-if="advice.length>1">{{tr('Elk voorstel dekt op zichzelf het hele tekort.')}}</small>
 <div v-for="a in advice" :key="a.id" class="advice">
 <h3>{{a.name}} <b class="ok">+{{fmt(a.gain)}} {{tr('MW netto')}}</b></h3>
 <div class="station-row" v-for="c in a.changes" :key="c.name">
 <span>{{c.name}}<small>{{fmt(c.oldClock)}}% → {{fmt(c.clock)}}{{tr('% klok per machine')}}</small></span>
 <b>{{c.added?'+'+c.added+' extra':tr('Geen extra')}} · {{c.count}} {{tr('totaal')}}</b>
 </div>
 <small v-for="l in a.lines" :key="l.name">{{tr(l.name)}} · {{fmt(l.actual)}} {{tr(l.unit)}} · {{l.lanes}} × Mk.{{l.tier}}</small>
 <div class="station-row net">{{tr('Reserve na aanpassing')}} <b>{{fmt(Math.max(0,a.reserve))}} MW</b></div>
 </div>
 <small>{{tr('Gebruik de bestaande bronkwaliteit en zet het aantal generatoren vast. Extra pompen zijn niet meegerekend.')}}</small>
 </template>
 <template v-else-if="proposal">
 <div class="mine-options">
 <label>Miner<select v-model.number="stationMk" :aria-label="tr('Miner voor kolen')"><option v-for="i in 3" :key="i" :value="i" :disabled="!canMine(i)">Miner Mk.{{i}}{{canMine(i)?'':tr(' · Tier ')+machineTiers.get('Miner Mk.'+i)}}</option></select></label>
 <label>{{tr('Kolenbron')}}<select v-model.number="stationPurity" :aria-label="tr('Zuiverheid kolenbron')"><option value="0.5">{{tr('Onzuiver')}}</option><option value="1">{{tr('Normaal')}}</option><option value="2">{{tr('Puur')}}</option></select></label>
 </div>
 <div class="station-row"><span>{{proposal.generator.data.count}} × Coal Generator</span><b>+{{fmt(proposal.budget.produced)}} MW</b></div>
 <div class="station-row" v-for="(n,i) in [proposal.coal,proposal.water]" :key="n.id">
 <span>{{n.data.count}} × {{machineName(n.data)}} · {{fmt(n.data.clock)}}%<small>{{fmt(proposal.lines[i].actual)}} {{tr(proposal.lines[i].unit)}} · {{proposal.lines[i].lanes}} × {{tr(proposal.lines[i].name)}} Mk.{{proposal.lines[i].tier}}</small></span><b>−{{fmt(watts(n.data))}} MW</b></div>
 <div class="station-row net"><span>{{tr('Netto')}} {{fmt(proposal.budget.balance)}} MW</span><b class="ok">{{fmt(Math.max(0,proposal.margin))}} {{tr('MW reserve')}}</b></div>
 <small>{{tr('Zonder extra pompen. Voor het opstarten is tijdelijk externe stroom nodig.')}}</small>
 <small v-if="!unlocked('3-1')||!canMine(stationMk)" class="warn">{{tr('Vereist Coal Power en de gekozen miner.')}}</small>
 <button class="accent" :disabled="!!error||!unlocked('3-1')||!canMine(stationMk)" @click="createStation"><Plus/>{{tr('Kolencentrale aanmaken')}}</button>
 </template>
 <small class="warn" v-else>{{tr('Het tekort is te groot voor één groep van 9.999 generatoren.')}}</small>
 </div>
 <button class="generators" v-if="power.balance<0" @click="generatorList">{{tr('Andere generatoren bekijken')}}</button>
 <template v-if="sites.length>1">
 <h3>{{tr('Alle fabrieken')}} <b v-if="allSites.every(f=>f.balance!==null)" :class="combined<0?'deficit':'ok'">{{balanceLabel(combined)}}</b></h3>
 <small>{{tr('Dit totaal geldt alleen als alle fabrieken op hetzelfde stroomnet zitten, inclusief eventuele kopieën.')}}</small>
 <button v-for="f in allSites" :key="f.id" class="entry" @click="sitePower(f.id)"><span>{{f.name||tr('Naamloos')}} {{f.id===active?tr('· hier'):''}}</span><b :class="(f.balance??0)<0?'deficit':'ok'">{{f.balance===null?tr('Onbekend'):balanceLabel(f.balance)}}</b><ChevronRight/></button>
 </template>
 <h3>{{tr('Vermogen per machinegroep')}}</h3>
 <button v-for="r in byPower" :key="r.n.id" class="entry" @click="jump(r.n.id)">
 <img :src="icon(recipe(r.n).icon)" alt=""><span>{{r.n.data.recipe}}<small>{{r.n.data.count}} × {{machineName(r.n.data)}}{{r.nominal<0?' · '+fmt(r.running*100)+tr('% benut'):''}}</small></span><b :class="{ok:r.nominal<0}">{{r.nominal<0?'+':'−'}}{{fmt(r.nominal<0?r.produced:r.load)}} MW</b><ChevronRight/></button>
 </template>
 <template v-if="tab==='Machines'">
 <h3>{{tr('Bouwlijst')}} <b>{{total}} {{tr(total===1?'machine':'machines')}}</b></h3>
 <button v-for="{n} in buildingList" :key="n.id" class="entry" @click="jump(n.id)"><img :src="icon(recipe(n).icon)" alt=""><span>{{n.data.count}} × {{machineName(n.data)}}<small>{{n.data.recipe}} · {{fmt(n.data.clock)}}{{tr('% klok')}}</small></span><small>{{shards(n.data)*n.data.count}} shards · {{n.data.loops*n.data.count}} loops</small><ChevronRight/></button>
 </template>
 <template v-if="tab==='Verbindingen'">
 <small>{{tr('Doorvoer en capaciteit per verbinding. Klik om het type te wijzigen.')}}</small>
 <button v-for="e in edges" :key="e.id" class="entry" @click="jump(e.id,true)">
 <img :src="icon(e.data!.item)" alt=""><span>{{e.data!.item}}<small>{{nodeTitle(e.source)}} → {{nodeTitle(e.target)}}</small></span>
 <b v-for="t in [plan.traffic.get(e.id)]" :key="e.id" :class="{deficit:t?.limited}">{{t?(t.lanes>1?t.lanes+' × ':'')+'Mk.'+t.tier:'?'}}<small v-if="t">{{fmt(t.actual)}} / {{fmt(t.capacity)}} {{tr(t.unit)}}</small></b><ChevronRight/></button>
 <p v-if="!edges.length">{{tr('Nog geen verbindingen.')}}</p>
 </template>
 <template v-if="tab==='Materialen'">
 <p v-if="!missing.length">{{tr('Geen tekorten op de materiaalingangen.')}}</p>
 <button v-for="m in missing" :key="m.id+m.item" class="entry" @click="jump(m.id)"><span>{{m.item}}<small>{{nodeTitle(m.id)}}</small></span><b class="deficit">{{fmt(m.value)}} {{tr(transport(m.item).unit)}} {{tr('tekort')}}</b><ChevronRight/></button>
 </template>
 </div></dialog>
 <small v-if="plan.unresolved.length" class="warn">{{tr('Terugkoppeling gevonden. Voor')}} {{plan.unresolved.length}} {{tr('kaarten wordt alleen de ingestelde capaciteit getoond.')}}</small>
 <main :class="{viewonly:role==='viewer'}" ref="canvas" @pointerdown.capture="grabLine" @dragover.prevent @drop.prevent="drop">
 <VueFlow :nodes-draggable="role!=='viewer'" :nodes-connectable="role!=='viewer'" :elements-selectable="role!=='viewer'" v-model:nodes="nodes" v-model:edges="edges" :fit-view="fitInitially" :min-zoom=".05" :max-zoom="2" color-mode="dark" :is-valid-connection="valid" @node-drag-stop="fitCanvas(true)" @connect="connect" @connect-end="connectEnd" :delete-key-code="role==='viewer'?null:['Delete','Backspace']">
 <Background color="#33404f" :gap="22" :size="1.1"/><Controls/><MiniMap pannable zoomable node-color="#529b98" mask-color="#0b1019aa"/>
 <template #edge-transport="edge">
 <TransportEdge v-bind="edge" :drag="rewire?.id===edge.id?rewire:undefined" :bounds="bounds" :branch="plan.machines.get(edge.source)?.data.recipe.startsWith('@split:')" :item="edge.data?.item??''" :traffic="plan.traffic.get(edge.id)"/>
 </template>
 <template #node-machine="{id,data,selected:active}">
 <div v-if="junction(data.recipe)" :class="['junction',junction(data.recipe),{active}]" :title="byName.get(data.recipe)!.icon">
 <Handle v-for="p in junctionPorts(data.recipe,id)" :key="p.handle" :id="p.handle" :type="p.out?'source':'target'" :position="p.position"
 :data-slot="p.i||undefined" :data-belt="p.edge?.id"
 :class="{occupied:!!p.edge,free:!p.edge,inlet:!p.out,dropzone:p.i&&rewire?.node===id&&rewire.slot===p.i}" :is-connectable="!p.edge" :aria-label="p.label" :title="p.label+tr(p.edge?p.i?' · sleep om te verplaatsen':' · verbonden':' · sleep een lijn')">{{p.i||(p.out?'→':'➜')}}</Handle>
 <strong>{{tr(byName.get(data.recipe)!.machine)}}</strong>
 <small>{{fmt(throughput(id,1))}} / min</small>

 </div>
 <template v-else>
 <article v-for="d in [plan.machines.get(id)?.data??data]" :key="id" :class="{active,raw:!byName.get(data.recipe)!.inputs.length}">
 <div class="head"><img :src="icon(byName.get(data.recipe)!.icon)" alt=""><div>{{data.recipe}}<small>{{d.count}} × {{machineName(d)}} {{plan.automatic.has(id)?tr('· Auto'):''}}</small></div></div>
 <div v-for="p in ports(data.recipe)" :key="p.item+p.rate" class="port" :class="{output:p.rate>0,warn:p.rate<0&&gaps.has(id+'|'+p.item)}">
 <Handle :type="p.rate>0?'source':'target'" :position="p.rate>0?Position.Right:Position.Left" :id="(p.rate>0?'out-':'in-')+p.item"/>
 <span>{{p.item}}</span><b v-if="p.rate<0&&deliveries?.has(id+'|'+p.item)">{{fmt(throughput(id,p.rate))}} {{tr('/ min verwerkt')}}</b><b v-else>{{fmt(throughput(id,p.rate))}} / min</b>
 <template v-if="p.rate<0">
 <button v-for="part in deliveries?.get(id+'|'+p.item)" :key="part.source" class="shipment incoming nodrag" :title="tr('Aanvoer vanuit ')+siteName(part.source)+tr(' · Open fabrieksoverzicht')" @click.stop="emit('overview')">
 <strong>{{tr('→ IN')}}</strong><span>{{siteName(part.source)}}</span><b>{{fmt(part.rate)}} {{tr(transport(p.item).unit)}}</b>
 </button>
 </template>
 <template v-else-if="shipments&&routedProducts.has(p.item)">
 <button v-for="part in shipments.get(id+'|'+p.item)" :key="part.target" class="shipment outgoing nodrag" :title="tr('Naar ')+siteName(part.target)+tr(' · Open fabrieksoverzicht')" @click.stop="emit('overview')">
 <strong>{{tr('UIT →')}}</strong><span>{{siteName(part.target)}}</span><b>{{fmt(part.rate)}} {{tr(transport(p.item).unit)}}</b>
 </button>
 <small class="remainder">{{tr('Nog vrij')}} <b>{{fmt(plan.spare.get(id+'|'+p.item)??0)}} {{tr(transport(p.item).unit)}}</b></small>
 </template>
 <small v-if="p.rate<0&&gaps.has(id+'|'+p.item)">{{tr('Tekort')}} {{fmt(gaps.get(id+'|'+p.item)!)}} / min</small>
 </div>
 <small class="load" v-if="(plan.usage.get(id)??1)<.999999">{{fmt(plan.usage.get(id)!*100)}}{{tr('% benut')}}</small>
 <template v-for="p in byName.get(data.recipe)!.outputs" :key="p.item">
 <small class="load" v-if="!routedProducts.has(p.item)&&plan.spare.has(id+'|'+p.item)&&edges.some(e=>e.source===id&&e.data?.item===p.item)">{{fmt(plan.spare.get(id+'|'+p.item)!)}} {{p.item}} {{tr('/ min over')}}</small>
 </template>
 <div class="foot"><span>{{data.clock}}{{tr('% klok')}} {{data.loops?"· ×"+fmt(boost(data)):""}}</span><span v-if="watts(d)<0" class="ok">+{{fmt(-watts(d)*(plan.usage.get(id)??0))}} MW</span><span v-else>{{fmt(watts(d))}} MW</span></div>
 </article>
 </template>
 </template>
 </VueFlow>
 <div v-if="rewire" class="rewire-tip" role="status">{{rewire.slot?rewire.swap?tr('Loslaten om lijnen te wisselen'):tr('Loslaten om te verplaatsen'):rewire.out?tr('Sleep naar een andere uitgang'):tr('Sleep naar een andere ingang')}} {{tr('· Esc annuleert')}}</div>
 </main>
 <div v-if="picker" class="backdrop" @pointerdown.self="picker=undefined" @keydown.esc="picker=undefined" @keydown.stop>
 <div role="dialog" :aria-label="tr('Machine verbinden')" class="picker" :style="{left:'clamp(8px,'+picker.x+'px,100vw - 368px)',top:'clamp(8px,'+picker.y+'px,100dvh - 460px)'}">
 <div class="rowtitle"><img :src="icon(picker.item)" alt=""><div><strong>{{picker.item}} · {{fmt(picker.rate)}} / min</strong><small>{{picker.out?tr('Verwerken met'):tr('Produceren met')}} · {{options.length}} {{tr('opties')}}</small></div><button :aria-label="tr('Keuzemenu sluiten')" @click="picker=undefined"><X/></button></div>
 <input type="search" ref="searchBox" v-model="search" :placeholder="tr('Zoek recept of machine')" @keydown.enter.prevent="options.length&&choose(options[0])">
 <div class="list">
 <button v-for="r in options" :key="r.name+r.mk" @click="choose(r)">
 <img :src="icon(r.icon)" alt=""><span>{{r.name}}{{r.alt?' · Alt.':''}}<small>{{suggestion(r)}} × {{r.machine}}</small>
 <small v-if="picker.out&&r.inputs.length>1">{{tr('Ook nodig ·')}} {{r.inputs.filter(a=>a.item!==picker?.item).map(a=>a.item).join(', ')}}</small></span><Plus/></button>
 <p v-if="!options.length">{{tr('Geen passend recept gevonden.')}}</p>
 </div><small>{{picker.remaining>0?fmt(picker.remaining)+' / min '+(picker.out?tr('beschikbaar'):tr('nodig'))+tr(' · bij 100% klok'):tr('Volledig verbonden · suggesties voor de hele aansluiting')}}</small></div></div>
 <div v-if="info&&selectedLink&&!picker" class="inspector transport" :key="selectedLink.id">
 <div class="rowtitle"><img :src="icon(info.item)" alt=""><div><strong>{{info.item}}</strong><small>{{tr(info.name)}}</small></div>
 <button :aria-label="tr('Sluiten')" @click="closeLink"><X/></button></div>
 <template v-for="out in [true,false]" :key="String(out)">
 <label v-if="portNumber(out?selectedLink.sourceHandle:selectedLink.targetHandle)" class="choose-port">{{out?tr('Uitgang splitter'):tr('Ingang merger')}}
 <select :aria-label="out?tr('Uitgang splitter'):tr('Ingang merger')" :value="portNumber(out?selectedLink.sourceHandle:selectedLink.targetHandle)" @change="switchPort(selectedLink,out,$event)">
 <option v-for="opt in portOptions(selectedLink,out)" :key="opt.i" :value="opt.i">{{opt.label}}</option>
 </select></label>
 </template>
 <div v-if="info.traffic" class="summary">
 <div>{{tr('Doorvoer')}} <b>{{fmt(info.traffic.actual)}} {{tr(info.unit)}}</b></div>
 <div>{{tr('Benodigd')}} <b>{{fmt(info.traffic.required)}} {{tr(info.unit)}}</b></div>
 <div>{{tr('Capaciteit')}} <b>{{fmt(info.traffic.capacity)}} {{tr(info.unit)}}</b></div>
 <div v-if="info.traffic.limited" class="blocked">{{tr('Knelpunt ·')}} {{fmt(info.traffic.required-info.traffic.capacity)}} {{tr(info.unit)}} {{tr('te weinig')}}</div>
 </div>
 <p v-else>{{tr('Doorvoer onbekend door terugkoppeling.')}}</p>
 <button :class="{chosen:!info.tier}" @click="setTransport(0)">{{tr('Automatisch')}} <small v-if="info.traffic">{{info.auto.lanes>1?info.auto.lanes+' × ':''}}Mk.{{info.auto.tier}}</small></button>
 <button v-for="(rate,i) in info.rates" :key="rate" :disabled="!unlocked(transportStep(info.fluid,i+1))" :class="{chosen:info.tier===i+1,slow:info.traffic&&rate*info.lanes+1e-6<info.traffic.required}" @click="setTransport(i+1,info.lanes)">Mk.{{i+1}} <small>{{unlocked(transportStep(info.fluid,i+1))?fmt(rate)+' '+tr(info.unit):tr('Tier ')+transportTier(info.fluid,i+1)}}</small></button>
 <label v-if="info.tier">{{tr('Parallelle lijnen')}} <input type="number" min="1" max="9999" :value="info.lanes" @change="setTransport(info.tier,+($event.target as HTMLInputElement).value)"></label>
 <WaterAdvice v-if="info.item==='Water'&&info.traffic" :key="selectedLink.id" :rate="info.traffic.required" :lanes="info.traffic.lanes" :tier="waterTier" :source="plan.machines.get(selectedLink.source)?.data.recipe==='Water'"/>
 <small>{{tr('Rood geeft een te lage capaciteit aan. Een stip boven het type betekent dat je het zelf hebt gekozen.')}}</small>
 <button class="warn" @click="flow.deleteElements({edges:[selectedLink]})"><Trash2/>{{tr('Verbinding verwijderen')}}</button>
 </div>
 <div v-else-if="selected&&kind(selected)&&!picker" class="inspector">
 <div class="rowtitle"><img :src="icon(recipe(selected).icon)" alt=""><div><strong>{{tr(recipe(selected).machine)}}</strong><small>{{recipe(selected).icon}}</small></div>
 <button :aria-label="tr('Sluiten')" @click="nodes=nodes.map(n=>({...n,selected:false}))"><X/></button></div>
 <div class="routing">
 <strong>{{kind(selected)==='split'?tr('Uitgangen'):tr('Ingangen')}} · {{recipe(selected).icon}}</strong>
 <template v-for="p in junctionPorts(selected.data.recipe,selected.id)" :key="p.handle">
 <label v-if="p.i&&p.edge"><span>{{p.out?tr('Naar'):tr('Van')}} {{nodeTitle(p.out?p.edge.target:p.edge.source)}}</span>
 <select :aria-label="tr('Verplaats ')+p.label" :value="p.i" @change="switchPort(p.edge,p.out,$event)">
 <option v-for="opt in portOptions(p.edge,p.out)" :key="opt.i" :value="opt.i">{{opt.label}}</option>
 </select></label>
 </template>
 <small>{{tr('Sleep een lijn naar een andere poort. Bij een bezette poort wisselen de lijnen.')}}</small>
 </div>
 <template v-if="kind(selected)==='split'">
 <label>{{tr('Verdeling')}}<select :aria-label="tr('Verdeling')" :value="selected.data.shares?'manual':selected.data.weighted?'weighted':'equal'" @change="splitMode(selected,$event)">
 <option value="equal">{{tr('Gelijk')}}</option><option value="manual">{{tr('Handmatig')}}</option><option value="weighted">{{tr('Naar vraag')}}</option>
 </select></label>
 <div v-if="selected.data.shares" class="shares">
 <div v-for="p in outlets" :key="p.i" class="share">
 <label>{{p.label}}<span><input type="number" min="0" max="100" step="0.01" :aria-label="tr('Percentage ')+p.label" :value="+selected.data.shares[p.i].toFixed(2)" @change="adjust(selected,p.i,$event)" @keydown.enter="($event.target as HTMLInputElement).blur()"> %</span></label>
 <input type="range" min="0" max="100" step="0.01" :aria-label="tr('Schuif ')+p.label" :value="selected.data.shares[p.i]" @input="adjust(selected,p.i,$event)">
 <small>{{nodeTitle(p.edge!.target)}} {{tr('· doel')}} {{fmt(plan.offered.get(p.edge!.id)??0)}} / min</small>
 </div>
 <button @click="update(selected,{shares:equalShares(outlets.map(p=>p.i))})">{{tr('Gelijk verdelen')}}</button>
 <small>{{tr('De laatste andere uitgang vult aan tot 100%. Als je een tak toevoegt of verwijdert, wordt de verdeling weer gelijk.')}}</small>
 </div>
 <small v-else-if="!selected.data.weighted">{{outlets.length}} {{tr('aangesloten ·')}} {{fmt(100/outlets.length)}}{{tr('% per uitgang')}}</small>
 </template>
 <div class="summary ports-detail">
 <div v-for="p in junctionPorts(selected.data.recipe,selected.id)" :key="p.handle">
 <span>{{p.label}}<small v-if="p.edge">{{p.edge.data?.item}}</small></span>
 <template v-if="p.edge">
 <span v-for="t in [plan.traffic.get(p.edge.id)]" :key="p.edge.id">
 <template v-if="t"><b>{{fmt(t.actual)}} {{tr(t.unit)}}</b><small :class="{warn:t.limited}">{{throughput(selected.id,1)>0?fmt(100*t.actual/throughput(selected.id,1)):0}}% · {{t.lanes>1?t.lanes+'× ':''}}Mk.{{t.tier}} · max. {{fmt(t.capacity)}}</small></template>
 <small v-else>{{tr('Onbekend')}}</small>
 </span>
 </template><small v-else>{{tr('Vrij')}}</small>
 </div></div>
 <small v-if="selected.data.shares">{{tr('Handmatige doelen blijven vast. De tabel toont de werkelijke doorvoer na beperkingen.')}}</small>
 <small v-else-if="kind(selected)==='split'">{{tr('Alleen aangesloten uitgangen tellen mee. Wat een tak niet kan verwerken, gaat waar mogelijk naar de andere takken.')}}</small>
 <small v-if="kind(selected)==='split'&&!transport(recipe(selected).icon).fluid">{{tr('Alle takken vervoeren')}} {{recipe(selected).icon}}{{tr('. Een Smart Splitter sorteert verschillende producten op één band. Gemengde banden worden nog niet ondersteund.')}}</small>
 <small>{{tr('Verwijder een zijtak om ongebruikte tussenstukken automatisch op te ruimen.')}}</small>
 </div>
 <div v-else-if="selected&&!picker" class="inspector" :key="selected.id">
 <div class="rowtitle"><img :src="icon(recipe(selected).icon)" alt=""><div><strong>{{selected.data.recipe}}</strong><small>{{machineName(selected.data)}}</small></div>
 <button :aria-label="tr('Sluiten')" @click="nodes=nodes.map(n=>({...n,selected:false}))"><X/></button></div>
 <label v-if="edges.some(e=>e.target===selected?.id)&&recipe(selected).machine!=='Space Elevator'&&plan.usage.has(selected.id)">{{tr('Aantal automatisch')}} <input type="checkbox" :checked="plan.automatic.has(selected.id)" @change="fixed(selected)"></label>
 <label>{{tr('Machines')}} <input type="number" min="1" max="9999" :value="selected.data.count" @change="change(selected,'count',$event)"></label>
 <small v-if="plan.automatic.has(selected.id)">{{tr('Volgt de aanvoer bij de eigen klok. Vul een aantal in om het vast te zetten.')}}</small>
 <small v-if="plan.usage.has(selected.id)">{{tr('Benutting')}} {{fmt(plan.usage.get(selected.id)!*100)}}{{tr('% · vermogen bij volle belasting')}}</small>
 <label v-if="recipe(selected).mineral">Miner<select :aria-label="tr('Minerniveau')" :value="selected.data.mk" @change="update(selected,{mk:+($event.target as HTMLSelectElement).value})"><option v-for="i in 3" :key="i" :value="i" :disabled="!canMine(i)">Miner Mk.{{i}}{{canMine(i)?'':tr(' · Tier ')+machineTiers.get('Miner Mk.'+i)}}</option></select></label>
 <label v-if="recipe(selected).purity">{{tr('Zuiverheid')}}<select :value="selected.data.purity" @change="update(selected,{purity:+($event.target as HTMLSelectElement).value})"><option value="0.5">{{tr('Onzuiver')}}</option><option value="1">{{tr('Normaal')}}</option><option value="2">{{tr('Puur')}}</option></select></label>
 <template v-if="recipe(selected).adjustable">
 <small v-if="!canClock(progress)" class="warn">{{tr('Vereist Power Slugs · Overclock Production')}}</small>
 <label>{{tr('Kloksnelheid %')}} <input type="number" :disabled="!canClock(progress)" min="1" max="250" step="any" :value="selected.data.clock" @change="change(selected,'clock',$event)"></label>
 <input :aria-label="tr('Klokregelaar')" type="range" :disabled="!canClock(progress)" min="1" max="250" :value="selected.data.clock" @input="update(selected,{clock:+($event.target as HTMLInputElement).value})">
 <template v-if="recipe(selected).machine!=='Resource Well Extractor'">
 <div class="rowtitle"><img :src="icon('Power Shard')" alt="">Power Shards <small>{{shards(selected.data)*selected.data.count}} {{tr('totaal')}}</small></div>
 <div class="steps"><button v-for="i in 4" :key="i" :disabled="i>1&&!canClock(progress)" :class="{accent:shards(selected.data)===i-1}" @click="update(selected,{clock:100+(i-1)*50})">{{i-1}}</button></div>
 <small>{{tr('Per machine · Klik voor de maximale klok.')}}</small>
 </template>
 <small v-else>{{tr('Stel de klok op de centrale drukregelaar in. Het verbruik daarvan staat apart.')}}</small>
 </template>
 <template v-if="recipe(selected).slots">
 <div class="rowtitle"><img :src="icon('Somersloop')" alt="">Somersloops <small>{{selected.data.loops*selected.data.count}} {{tr('totaal')}}</small></div>
 <div class="steps"><button v-for="i in recipe(selected).slots+1" :disabled="i>1&&!canBoost(progress)" :key="i" :class="{accent:selected.data.loops===i-1}" @click="update(selected,{loops:i-1})">{{i-1}}</button></div>
 <small v-if="!canBoost(progress)" class="warn">{{tr('Vereist Alien Technology · Production Amplifier')}}</small>
 <small v-else>{{tr('Per machine ·')}} {{fmt(boost(selected.data)*100)}}{{tr('% productie')}}</small>
 </template>
 <small v-else>{{tr('Deze machine ondersteunt geen Somersloops.')}}</small>
 <p v-if="recipe(selected).machine==='Space Elevator'">{{tr('Fasedoel over één minuut.')}}</p>
 <p v-if="recipe(selected).machine==='Alien Power Augmenter'">{{tr('Alleen basisvermogen, zonder netbonus.')}}</p>
 <div class="summary"><b>{{watts(selected.data)<0?tr('Opwekking'):tr('Verbruik')}} · {{fmt(watts(selected.data)<0?-watts(selected.data)*(plan.usage.get(selected.id)??0):watts(selected.data))}} MW</b>
 <div v-for="p in ports(selected.data.recipe)" :key="p.item+p.rate">{{p.rate>0?tr('Uit'):tr('In')}} · {{p.item}} <b>{{fmt(throughput(selected.id,p.rate))}} / min</b></div></div>
 <WaterAdvice v-if="selected.data.recipe==='Water'||selected.data.recipe==='Coal Generator'" :source="selected.data.recipe==='Water'" :tier="waterTier" :rate="materialRate(selected,'Water')"/>
 <small v-if="selected.data.recipe==='Coal Generator'">{{tr('Op volle belasting vraagt deze groep')}} {{fmt(materialRate(selected,'Coal'))}} {{tr('kolen/min en')}} {{fmt(materialRate(selected,'Water'))}} {{tr('m³ water/min.')}} <a href="https://satisfactory.wiki.gg/wiki/Coal-Powered_Generator" target="_blank" rel="noopener" style="color:var(--mint)">{{tr('Kolenstroom ↗')}}</a></small>
 <div class="actions"><button @click="duplicate(selected)"><Copy/>{{tr('Kopieer')}}</button><button class="warn" :aria-label="tr('Verwijder machine')" @click="flow.deleteElements({nodes:[selected]})"><Trash2/></button></div></div>
 <footer :inert="role==='viewer'"><button class="tidy" :disabled="!nodes.length" @click="tidy()"><LayoutGrid/>{{tr('Uitlijnen')}}</button><button v-if="previous" class="tidy" @click="tidy(true)"><Undo2/>{{tr('Herstellen')}}</button><label class="auto-fit"><input type="checkbox" v-model="autoFit"> {{tr('Automatisch in beeld')}}</label><small>{{tr('Sleep een lijn naar lege ruimte voor recepten')}}</small></footer>
</section>
</div>
</template>
