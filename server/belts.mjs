import {transport} from '../src/model.ts'

const list=v=>Array.isArray(v)?v.filter(Boolean):[]
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)?{x:p.x,y:p.y,z:Number.isFinite(p.z)?p.z:null}:null
const valid=id=>typeof id==='string'&&id.length>0&&id.length<=256

// Follow explicit FRM connections only. A vertical lift and its adjoining belt
// can have different endpoint coordinates even when directly connected.
export function beltAnalysis(data){
 const issues=[]
 const pieces=[...list(data.getBelts),...list(data.getLifts)]
 const report={total:pieces.length,checked:0,issues,partial:!data.getBelts||!data.getLifts}
 if(!pieces.length||!data.getFactory||!data.getExtractor)return report
 const segments=new Map(),incoming=new Map(),outgoing=new Map(),machines=new Map()
 const add=(map,key,b)=>{
  if(!valid(key))return
  if(!map.has(key))map.set(key,[])
  map.get(key).push(b)
 }
 for(const b of pieces){
  if(!valid(b.ID))continue
  if(segments.has(b.ID))return report
  segments.set(b.ID,b)
  add(outgoing,b.ConnectedTo0,b)
  add(incoming,b.ConnectedTo1,b)
 }
 for(const [index,m] of [...data.getFactory,...data.getExtractor].entries()){
  if(valid(m.ID))machines.set(m.ID,machines.has(m.ID)?null:{m,index})
 }
 // Multiple belts can feed different ingredients into the same assembler.
 // Allow them only when the other lines provably carry different products.
 function uniqueInput(m,edge,product){
  if(incoming.get(m.ID)?.length===1)return true
  if(report.partial)return false
  return incoming.get(m.ID)?.every(other=>{
   if(other===edge)return true
   const visited=new Set()
   while(segments.has(other.ConnectedTo0)){
    if(visited.has(other.ID))return false
    visited.add(other.ID)
    const previous=segments.get(other.ConnectedTo0)
    if(previous.ConnectedTo1!==other.ID)return false
    other=previous
   }
   const source=machines.get(other.ConnectedTo0)?.m
   const outputs=list(source?.production??source?.Production)
   return outputs.length>0&&outputs.every(p=>valid(p.Name)&&p.Name!==product)
  })
 }
 const checked=new Set()
 function trace(root,reverse){
  const starts=reverse?incoming:outgoing,ends=reverse?outgoing:incoming
  const from=reverse?'ConnectedTo1':'ConnectedTo0',to=reverse?'ConnectedTo0':'ConnectedTo1'
  const junction=reverse?/^Build_ConveyorAttachmentMerger_C_/:/^Build_ConveyorAttachmentSplitter_C_/
  const ports=(m,input)=>list(input?m.ingredients??m.Ingredients:m.production??m.Production)
  const rate=input=>input?'MaxConsumed':'MaxProd'
  const start=starts.get(root.m.ID)
  if(start?.length!==1||root.m.IsPaused||checked.has(start[0].ID))return
  const order=[{b:start[0],parent:null,load:0}],seen=new Set(),leaves=[]
  let choices=ports(root.m,reverse).filter(p=>valid(p.Name)&&!transport(p.Name).fluid)
  if(!choices.length)return
  for(const node of order){
   const b=node.b
   if(seen.has(b.ID)||b.Connected0===false||b.Connected1===false||!valid(b[to]))return
   seen.add(b.ID)
   const next=segments.get(b[to])
   if(next){
    if(next[from]!==b.ID||starts.get(b.ID)?.length!==1||ends.get(next.ID)?.length!==1)return
    order.push({b:next,parent:node,load:0})
   }else if(junction.test(b[to])){
    const children=starts.get(b[to])
    if(report.partial||ends.get(b[to])?.length!==1||!children?.length||children.length>3)return
    for(const child of children)order.push({b:child,parent:node,load:0})
   }else{
    const leaf=machines.get(b[to])
    if(!leaf||leaf.m.IsPaused||reverse&&ends.get(b[to])?.length!==1)return
    const available=ports(leaf.m,!reverse)
    choices=choices.filter(p=>available.some(q=>q.Name===p.Name))
    if(!choices.length)return
    leaves.push({node,leaf,available})
   }
  }
  if(choices.length!==1||!leaves.length)return
  const product=choices[0].Name,capacity=choices[0][rate(reverse)]
  if(!Number.isFinite(capacity)||capacity<=0)return
  for(const {node,leaf,available} of leaves){
   if(!reverse&&!uniqueInput(leaf.m,node.b,product))return
   const matches=available.filter(p=>p.Name===product)
   const n=matches[0]?.[rate(!reverse)]
   if(matches.length!==1||!Number.isFinite(n)||n<=0)return
   node.load=n
  }
  // Aggregate demand towards a splitter trunk, or supply towards a merger.
  // Never assume an equal share on branches with an unknown allocation.
  for(const n of order.reverse())if(n.parent)n.parent.load+=n.load
  const total=order.at(-1).load
  const rates=transport(product).rates
  const rows=[root.index,...leaves.map(l=>l.leaf.index)]
  for(const {b,load} of order){
   if(checked.has(b.ID)||load<total&&capacity+.01<total)continue
   const required=Math.min(load,capacity)
   const mk=rates.indexOf(b.ItemsPerMinute)+1
   const declared=/Mk\.?\s*(\d+)/i.exec(b.ClassName||b.Name)
   if(!mk||declared&&Number(declared[1])!==mk)continue
   checked.add(b.ID)
   if(required<=b.ItemsPerMinute+.01)continue
   const upgrade=rates.findIndex(n=>n+.01>=required)+1
   const first=point(b.location0),last=point(b.location1)
   issues.push({id:b.ID,product,required,mk,upgrade,speed:b.ItemsPerMinute,
    lift:b.ID.includes('Lift'),rows:rows.slice(0,32),first,last})
  }
 }
 for(const m of machines.values())if(m)trace(m,false)
 for(const m of machines.values())if(m)trace(m,true)
 report.checked=checked.size
 return report
}
