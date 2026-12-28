import {freight} from './freight.ts'
import {byName,machine,link,kind,recipe,transport,matchesPorts,outlet,example,amount,calculateChain,type Machine,type Link} from './model.ts'
import {upgrade} from './junctions.ts'
import type {Entry,Progress,Route} from './account'
export function parse(raw:string){
 const doc=JSON.parse(raw)
 if(doc.version!==1||typeof doc.name!=='string'||!Array.isArray(doc.nodes)||!Array.isArray(doc.edges))throw Error()
 const map=new Map<string,Machine>()
 for(const {id,data,position} of doc.nodes){
  if(map.has(id)||typeof id!=='string'||!byName.has(data.recipe)||!Number.isInteger(data.count)||data.count<1||data.count>9999||!Number.isFinite(data.clock)||data.clock<1||data.clock>250||![position.x,position.y].every(Number.isFinite))throw Error()
  const n=machine(data.recipe,position.x,position.y,data.count)
  const {loops=0,mk=1,purity=1}=data
  if(![1,2,3].includes(mk)||![.5,1,2].includes(purity)||!Number.isInteger(loops)||loops<0||loops>recipe(n).slots)throw Error()
  if(data.shares&&kind(n)==='split'&&typeof data.shares==='object'&&!Array.isArray(data.shares))n.data.shares=data.shares
  Object.assign(n.data,{weighted:data.weighted===true,fixed:data.fixed===true,clock:recipe(n).adjustable?data.clock:100,loops,mk,purity});map.set(id,n)
 }
 const links:Link[]=[]
 for(const {source,target,item,tier=0,lanes=1,outPort=0,inPort=0} of doc.edges){
  const a=map.get(source),b=map.get(target)
  if(!a||!b||a===b||!recipe(a).outputs.some(p=>p.item===item)||!recipe(b).inputs.some(p=>p.item===item)||links.some(e=>e.source===a.id&&e.target===b.id&&e.data?.item===item))throw Error()
  if(!Number.isInteger(tier)||tier<0||tier>transport(item).rates.length||!Number.isInteger(lanes)||lanes<1||lanes>9999)throw Error()
  const edge=link(a.id,b.id,item)
  if(outPort&&[1,2,3].includes(outPort))edge.sourceHandle+='|'+outPort
  if(inPort&&[1,2,3].includes(inPort))edge.targetHandle+='|'+inPort
  links.push({...edge,data:{item,tier,lanes}})
 }
 const graph=upgrade([...map.values()],links)
 for(const n of graph.nodes)if(n.data.shares&&!matchesPorts(n.data.shares,graph.edges.filter(e=>e.source===n.id).map(outlet)))n.data.shares=undefined
 return {...graph,name:doc.name as string}
}

type Graph={nodes:Machine[],edges:Link[]}
type Port={item:string,total:number,left:number}
type Site={exports:Map<string,{target:string,rate:number}[]>,deliveries:Map<string,{source:string,rate:number}[]>,inputs:Port[],outputs:Port[],plan:ReturnType<typeof calculateChain>}
export function network(items:Entry[],routes:Route[],progress:Progress,active?:string,editor?:Graph){
 const sites=new Map<string,Site>(),rates=new Map<string,number>()
 const transportPlans=new Map<string,ReturnType<typeof freight>>()
 const pending=new Set(items.map(f=>f.id))
 // Resolve upstream factories first. Earlier routes have priority on shared stock.
 while(pending.size){
  const before=pending.size
  for(const f of items){
   if(!pending.has(f.id))continue
   const incoming=routes.filter(r=>r.target===f.id)
   if(incoming.some(r=>pending.has(r.source)))continue
   pending.delete(f.id)
   let graph:Graph
   try{
    if(editor&&active===f.id)graph=editor
    else if(f.raw)graph=parse(f.raw)
    else {const g=example();graph=upgrade(g.nodes,g.edges)}
   }catch{continue}
   const {nodes,edges}=graph
   const local=new Set(edges.map(e=>e.target+'|'+e.data?.item))
   const inputs:Port[]=[],outputs:Port[]=[]
   const deliveries:Site['deliveries']=new Map()
   const imports=new Map<string,number>()
   function port(list:Port[],item:string){
    let p=list.find(p=>p.item===item)
    if(!p){p={item,total:0,left:0};list.push(p)}
    return p
   }
   const sockets:{key:string,item:string,left:number}[]=[]
   for(const n of nodes)if(!kind(n))for(const p of recipe(n).inputs){
    const key=n.id+'|'+p.item
    if(local.has(key))continue
    const input=port(inputs,p.item),need=amount(n.data,p.rate)
    input.total+=need
    input.left+=need
    sockets.push({key,item:p.item,left:need})
   }
   // Size each route once, across all receiving sockets. Only a transport
   // bottleneck should turn the line red, not a shortage at the producer.
   for(const r of incoming){
    const supply=sites.get(r.source)?.outputs.find(o=>o.item===r.item)
    const input=inputs.find(p=>p.item===r.item)
    const wanted=Math.max(0,Math.min(input?.left??0,supply?.left??0,r.limit??Infinity))
    const trip=freight(r,wanted,progress,items)
    transportPlans.set(r.id,trip)
    const sent=Math.min(wanted,trip.capacity??(trip.vehicle?r.station:undefined)??Infinity)
    rates.set(r.id,sent)
    if(!supply||!input||!sent)continue
    supply.left-=sent
    input.left-=sent
    let rest=sent
    for(const socket of sockets){
     if(socket.item!==r.item||!socket.left)continue
     const rate=Math.min(socket.left,rest)
     const parts=deliveries.get(socket.key)??[]
     parts.push({source:r.source,rate})
     deliveries.set(socket.key,parts)
     imports.set(socket.key,(imports.get(socket.key)??0)+rate)
     socket.left-=rate
     rest-=rate
     if(rest<=0)break
    }
   }
   const plan=calculateChain(nodes,edges,progress,imports)
   for(const n of nodes)if(!kind(n))for(const p of recipe(n).outputs){
    const spare=plan.spare.get(n.id+'|'+p.item)??0
    if(!spare&&edges.some(e=>e.source===n.id&&e.data?.item===p.item))continue
    const output=port(outputs,p.item)
    output.total+=spare;output.left+=spare
   }
   sites.set(f.id,{inputs,outputs,plan,deliveries,exports:new Map()})
  }
  if(before===pending.size)break
 }
 // Attribute each factory-level transfer once, using only the surplus after
 // local consumption. Use the same target priority as the transport list.
 for(const target of sites.keys())for(const r of routes){
  if(r.target!==target)continue
  const site=sites.get(r.source)
  if(!site)continue
  let remaining=rates.get(r.id)??0
  for(const n of site.plan.machines.values()){
   if(kind(n)||!recipe(n).outputs.some(p=>p.item===r.item))continue
   const key=n.id+'|'+r.item
   const free=site.plan.spare.get(key)??0
   if(remaining>0&&!free)continue
   const rate=Math.min(free,remaining)
   const parts=site.exports.get(key)??[]
   parts.push({target,rate})
   site.exports.set(key,parts)
   if(free>rate)site.plan.spare.set(key,free-rate)
   else site.plan.spare.delete(key)
   remaining-=rate
   if(remaining<=1e-8)break
  }
 }
 return {sites,rates,transportPlans}
}
export function cyclic(routes:Route[],source:string,target:string){
 const seen=new Set([target])
 for(const id of seen)for(const r of routes)if(r.source===id)seen.add(r.target)
 return seen.has(source)
}
