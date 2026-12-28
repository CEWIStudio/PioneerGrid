import {kind,link,machine,recipe,dimension,type Machine,type Link,type Kind} from './model.ts'

export function portItem(handle?:string|null){
 return handle?.replace(/^(out|in)-/,'').split('|')[0]
}
export function portNumber(handle?:string|null){
 const n=Number(handle?.split('|')[1])
 return [1,2,3].includes(n)?n:0
}

// Reserve saved and manually chosen sockets first, then assign old unnumbered
// connections. A straight-through connection prefers the middle socket.
function sockets(nodes:Machine[],edges:Link[]){
 const types=new Map(nodes.map(n=>[n.id,kind(n)]))
 const result=edges.map(e=>({...e}))
 for(const side of ['source','target'] as const){
  const key=side==='source'?'sourceHandle':'targetHandle'
  const mode=side==='source'?'split':'merge'
  const used=new Map<string,Set<number>>()
  const ordered=[...result].sort((a,b)=>portNumber(b[key])-portNumber(a[key]))
  for(const e of ordered){
   const id=e[side],base=(side==='source'?'out-':'in-')+e.data!.item
   if(types.get(id)!==mode){e[key]=base;continue}
   const reserved=used.get(id)??new Set<number>()
   const slot=[portNumber(e[key]),2,3,1].find(i=>i&&!reserved.has(i))
   if(!slot)throw Error('Geen vrije aansluiting')
   reserved.add(slot)
   used.set(id,reserved)
   e[key]=base+'|'+slot
  }
 }
 return result
}

function locate(anchor:Machine,other:Machine,split:boolean,nodes:Machine[]){
 const a=anchor.position,b=other.position
 const left=split?a:b,right=split?b:a
 const width=kind(split?anchor:other)?94:204
 const x=right.x-left.x-width>=170?(left.x+width+right.x)/2-47:a.x+(split?256:-130)
 const y=a.y+(kind(anchor)?0:38)
 for(let row=0;;row++){
  const top=y+Math.ceil(row/2)*(row%2?108:-108)
  if(nodes.every(n=>x+120<n.position.x||x>n.position.x+(kind(n)?112:222)||top+82<n.position.y||top>n.position.y+(kind(n)?80:154)))return {x,y:top}
 }
}

// Resolve the logical port even when the user starts again on the machine.
function hub(id:string,mode:Kind,item:string,nodes:Machine[],edges:Link[]){
 const side=mode==='split'?'source':'target',other=side==='source'?'target':'source'
 const seen=new Set<string>()
 while(!seen.has(id)){
  seen.add(id)
  const adjacent=edges.filter(e=>e[side]===id&&e.data!.item===item)
  const n=nodes.find(n=>n.id===id)!
  if(kind(n)===mode&&adjacent.length<3)break
  const next=adjacent.find(e=>nodes.some(m=>m.id===e[other]&&kind(m)===mode))
  if(!next)break
  id=next[other]
 }
 return id
}

export function insert(nodes:Machine[],edges:Link[],edge:Link,legacy=false){
 const item=edge.data!.item
 const source=portNumber(edge.sourceHandle)?edge.source:hub(edge.source,'split',item,nodes,edges)
 const target=portNumber(edge.targetHandle)?edge.target:hub(edge.target,'merge',item,nodes,edges)
 if(edges.some(e=>(portNumber(edge.sourceHandle)&&e.source===source&&e.sourceHandle===edge.sourceHandle)||(portNumber(edge.targetHandle)&&e.target===target&&e.targetHandle===edge.targetHandle)))return {nodes,edges}
 if(source===target||edges.some(e=>e.source===source&&e.target===target&&e.data!.item===item))return {nodes,edges}
 nodes=[...nodes];edges=[...edges]
 function attach(id:string,otherId:string,mode:Kind){
  const split=mode==='split',side=split?'source':'target'
  const anchor=nodes.find(n=>n.id===id)!
  const attached=edges.filter(e=>e[side]===id&&e.data!.item===item)
  if(!attached.length||kind(anchor)===mode&&attached.length<3)return id
  const {x,y}=locate(anchor,nodes.find(n=>n.id===otherId)!,split,nodes)
  const j=machine('@'+mode+':'+item,x,y)
  if(legacy&&split)j.data.weighted=true
  nodes.push(j)
  const old=attached.at(-1)!
  const handle=split?'sourceHandle':'targetHandle'
  edges=edges.map(e=>e===old?{...e,[side]:j.id,[handle]:undefined}:e)
  const trunk=split?link(id,j.id,item):link(j.id,id,item)
  trunk[handle]=old[handle]
  edges.push(trunk)
  return j.id
 }
 const from=attach(source,target,'split')
 const to=attach(target,from,'merge')
 edges.push({...edge,source:from,target:to})
 return {nodes,edges:sockets(nodes,edges)}
}

export function upgrade(nodes:Machine[],edges:Link[]){
 if(nodes.some(kind))return {nodes,edges:sockets(nodes,edges)}
 let graph={nodes,edges:[] as Link[]}
 for(const e of edges)graph=insert(graph.nodes,graph.edges,e,true)
 return graph
}

export function simplify(nodes:Machine[],edges:Link[]){
 for(;;){
  const j=nodes.find(n=>kind(n)&&(
   edges.filter(e=>e.target===n.id).length<(kind(n)==='merge'?2:1)||
   edges.filter(e=>e.source===n.id).length<(kind(n)==='split'?2:1)))
  if(!j)return {nodes,edges}
  const into=edges.filter(e=>e.target===j.id),out=edges.filter(e=>e.source===j.id)
  nodes=nodes.filter(n=>n!==j)
  edges=edges.filter(e=>e.target!==j.id&&e.source!==j.id)
  if(into.length===1&&out.length===1){
   const a=into[0],b=out[0],item=recipe(j).icon
   const manual=[a,b].filter(e=>e.data!.tier).sort((a,b)=>dimension(a,0).capacity-dimension(b,0).capacity)
   if(a.source!==b.target&&!edges.some(e=>e.source===a.source&&e.target===b.target&&e.data!.item===item))
    edges.push({...link(a.source,b.target,item),sourceHandle:a.sourceHandle,targetHandle:b.targetHandle,data:manual[0]?.data??{item}})
  }
 }
}

// Exchange endpoints atomically. The material, percentage and belt stay with
// their original route, including when both sockets were occupied.
export function movePort(nodes:Machine[],edges:Link[],edgeId:string,out:boolean,to:number){
 const key=out?'sourceHandle':'targetHandle',side=out?'source':'target'
 const e=edges.find(e=>e.id===edgeId)
 if(!e||![1,2,3].includes(to))return {nodes,edges}
 const from=portNumber(e[key]),id=e[side]
 const node=nodes.find(n=>n.id===id)
 if(!node||kind(node)!==(out?'split':'merge')||!from||from===to)return {nodes,edges}
 const handle=(out?'out-':'in-')+e.data!.item+'|'+to
 const other=edges.find(a=>a[side]===id&&a[key]===handle)
 const moved=edges.map(a=>a===e?{...a,[key]:handle}:a===other?{...a,[key]:e[key]}:a)
 if(out&&node.data.shares){
  const shares={...node.data.shares,[to]:node.data.shares[from]}
  if(other)shares[from]=node.data.shares[to]
  else delete shares[from]
  nodes=nodes.map(n=>n.id===id?{...n,data:{...n.data,shares}}:n)
 }
 return {nodes,edges:moved}
}
