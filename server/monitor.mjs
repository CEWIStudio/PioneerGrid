import {beltAnalysis} from './belts.mjs'
import {siteId} from './fleet.mjs'
import {diagnose,machineState,trippedCircuits} from './diagnosis.mjs'
const feeds={getPower:'Power',getFactory:'Production',getExtractor:'Extraction',getStorageInv:'Storage',getGenerators:'Generators',getTrains:'Trains',getVehicles:'Vehicles',getDrone:'Drones',getResourceSink:'AWESOME Sink',getSpaceElevator:'Space elevator'}
const num=v=>Number.isFinite(v)?v:0
const label=v=>typeof v==='string'?v.slice(0,140):''
const rows=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[]
export async function dashboard(read,session){
 const name=await session()
 const missing=[],data={}
 const queue=Object.keys(feeds)
 async function collect(){
  while(queue.length){
   const key=queue.shift()
   try{
    const list=await read(key)
    if(!Array.isArray(list))throw Error()
    data[key]=rows(list)
   }catch{missing.push(feeds[key])}
  }
 }
 const conveyors=async key=>{
   try{
    const list=await read(key)
    if(Array.isArray(list))data[key]=rows(list)
   }catch{ /* Older FRM versions may not expose both endpoints. */ }
 }
 await Promise.all([collect(),collect(),collect(),conveyors('getBelts'),conveyors('getLifts')])
 if(name!==await session()||!Object.keys(feeds).some(key=>data[key]))throw Error()
 const products=new Map(),types=new Map(),issues=new Map()
 function item(it){
  const key=label(it.ClassName)||label(it.Name)
  if(!products.has(key))products.set(key,{name:label(it.Name)||key,made:0,used:0,max:0,stock:0})
  return products.get(key)
 }
 // Keep full-load demand separate from actual consumption, which falls during starvation.
 const flows=new Map()
 function addFlow(it,output,index){
  const name=label(it.Name)||label(it.ClassName)
  if(!name)return
  if(!flows.has(name))flows.set(name,{name,made:0,used:0,supply:0,demand:0,sources:[],consumers:[]})
  const flow=flows.get(name)
  for(const [key,field] of output?[['made','CurrentProd'],['supply','MaxProd']]:[['used','CurrentConsumed'],['demand','MaxConsumed']]){
   const value=it[field]
   flow[key]=flow[key]!==null&&Number.isFinite(value)&&value>=0?flow[key]+value:null
  }
  flow[output?'sources':'consumers'].push(index)
 }
 const machines=[]
 const tripped=trippedCircuits(data.getPower)
 for(const [feed,mode] of [['getFactory','factory'],['getExtractor','extractor']])for(const m of data[feed]??[]){
  const type=label(m.Name)||label(m.ClassName)||'Unknown'
  if(!types.has(type))types.set(type,{name:type,count:0,active:0,paused:0,power:0})
  const t=types.get(type)
  t.count++
  if(m.IsPaused)t.paused++
  else if(m.IsProducing)t.active++
  const [reason,detail]=diagnose(m,mode,tripped)
  const {x,y,z}=m.location??{}
  const position=Number.isFinite(x)&&Number.isFinite(y)?{x,y,z:Number.isFinite(z)?z:null}:null
  machines.push({id:siteId(m,mode),name:type,recipe:label(m.Recipe)||label(rows(m.production??m.Production)[0]?.Name),
   position,reason,detail,state:machineState(m)})
  if(m.IsProducing===false||m.IsPaused){
   const key=JSON.stringify([type,reason,detail])
   if(!issues.has(key))issues.set(key,{type,reason,detail,count:0})
   issues.get(key).count++
  }
  t.power+=num(m.PowerInfo?.PowerConsumed)
  for(const out of rows(m.production??m.Production)){
   if(!m.IsPaused)addFlow(out,true,machines.length-1)
   const r=item(out)
   r.made+=num(out.CurrentProd)
   r.max+=num(out.MaxProd)
  }
  for(const input of rows(m.ingredients??m.Ingredients)){
   if(!m.IsPaused)addFlow(input,false,machines.length-1)
   item(input).used+=num(input.CurrentConsumed)
  }
 }
 for(const store of data.getStorageInv??[])for(const stack of rows(store.Inventory))item(stack).stock+=num(stack.Amount)
 const grids=data.getPower?.map(g=>({id:num(g.CircuitGroupID),made:num(g.PowerProduction),used:num(g.PowerConsumed),capacity:num(g.PowerCapacity),peak:num(g.PowerMaxConsumed),trip:g.FuseTriggered===true,battery:num(g.BatteryCapacity)>0?num(g.BatteryPercent):null}))
 return {session:name,missing,machines,belts:beltAnalysis(data),flows:[...flows.values()],issues:[...issues.values()],grids,at:Date.now(),products:[...products.values()],types:[...types.values()],
  storage:data.getStorageInv?.length,generators:data.getGenerators?.length,trains:data.getTrains?.length,derailed:data.getTrains?.filter(t=>t.Derailed).length,vehicles:data.getVehicles?.length,drones:data.getDrone?.length,
  coupons:data.getResourceSink?.reduce((sum,s)=>sum+num(s.NumCoupon),0),
  elevator:data.getSpaceElevator?.flatMap(e=>rows(e.CurrentPhase).map(p=>({name:label(p.Name),left:num(p.RemainingCost),total:num(p.TotalCost)})))}
}
