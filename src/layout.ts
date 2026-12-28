import {kind,recipe,type Machine,type Link} from './model.ts'
import {portNumber} from './junctions.ts'

export const cardWidth=204, hubWidth=94
export function cardHeight(n:Machine){
 const r=recipe(n)
 return n.measured?.height??(kind(n)?62:90+28*(r.inputs.length+r.outputs.length))
}

type Cell={id:string,height:number,order:number,parents:Cell[],children:Cell[]}
// Arrange from source to sink. Reserve a lane for links spanning several columns.
export function arrange(nodes:Machine[],edges:Link[]){
 const byId=new Map(nodes.map(n=>[n.id,n]))
 const rank=new Map(nodes.map(n=>[n.id,0]))
 const incoming=new Map(nodes.map(n=>[n.id,0]))
 const next=new Map(nodes.map(n=>[n.id,[] as string[]]))
 for(const e of edges){
  next.get(e.source)?.push(e.target)
  incoming.set(e.target,incoming.get(e.target)!+1)
 }
 const queue=nodes.filter(n=>!incoming.get(n.id)).map(n=>n.id)
 const seen=new Set<string>()
 // Cut feedback edges for layout only, leaving the factory connections intact.
 while(seen.size<nodes.length){
  if(!queue.length)queue.push(nodes.find(n=>!seen.has(n.id))!.id)
  const id=queue.shift()!
  if(seen.has(id))continue
  seen.add(id)
  for(const target of next.get(id)??[]){
   if(seen.has(target)||!byId.has(target))continue
   rank.set(target,Math.max(rank.get(target)!,rank.get(id)!+1))
   incoming.set(target,incoming.get(target)!-1)
   if(!incoming.get(target))queue.push(target)
  }
 }
 const columns:Cell[][]=[]
 const cells=new Map<string,Cell>()
 const inputOrder=new Map<Cell,Map<Cell,number>>()
 function cell(id:string,col:number,height:number,order:number):Cell{
  const c={id,height,order,parents:[],children:[]}
  const column=columns[col]??=[]
  column.push(c)
  return c
 }
 for(const n of nodes)cells.set(n.id,cell(n.id,rank.get(n.id)!,cardHeight(n),n.position.y))
 for(const e of edges){
  let a=cells.get(e.source)!,b=cells.get(e.target)!
  if(!a||!b||rank.get(a.id)!>=rank.get(b.id)!)continue
  const port=portNumber(e.sourceHandle)
  if(port)b.order=a.order+(port-2)*180
  for(let i=rank.get(e.source)!+1;i<rank.get(e.target)!;i++){
   const pass=cell('',i,52,a.order)
   pass.parents.push(a);a.children.push(pass);a=pass
  }
  a.children.push(b);b.parents.push(a)
  const inputs=recipe(byId.get(b.id)!).inputs
  const index=inputs.findIndex(p=>p.item===e.data?.item)
  const offsets=inputOrder.get(a)??new Map<Cell,number>()
  offsets.set(b,(index-(inputs.length-1)/2)/Math.max(inputs.length,1))
  inputOrder.set(a,offsets)
 }
 for(const col of columns)col.sort((a,b)=>a.order-b.order)
 for(let step=0;step<4;step++){
  const forward=step%2===0
  for(const col of forward?columns:[...columns].reverse()){
   const score=(c:Cell)=>{
    const neighbors=forward?c.parents:c.children
    return neighbors.length?neighbors.reduce((s,n)=>s+n.order+(forward?0:inputOrder.get(c)?.get(n)??0),0)/neighbors.length:c.order
   }
   col.sort((a,b)=>score(a)-score(b))
   col.forEach((c,i)=>c.order=i-(col.length-1)/2)
  }
 }
 const positions=new Map<string,{x:number,y:number}>()
 let x=0
 for(const col of columns){
  const gap=34
  const width=col.some(c=>c.id&&!kind(byId.get(c.id)!))?cardWidth:hubWidth
  const occupied=col.filter(c=>c.id)
  const offsets=col.map(c=>c.id?c.height:Math.max(c.height,...occupied.map(o=>o.height)))
  let y=-(offsets.reduce((s,h)=>s+h+gap,0)-gap)/2
  for(const [i,c] of col.entries()){
   if(c.id)positions.set(c.id,{x:x+(width-(kind(byId.get(c.id)!)?hubWidth:cardWidth))/2,y:Math.round(y)})
   y+=offsets[i]+gap
  }
  x+=width+84
 }
 return nodes.map(n=>({...n,selected:false,position:positions.get(n.id)!}))
}
