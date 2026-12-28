import {siteId} from './fleet.mjs'
// Keep machine status and location in the same snapshot as the dashboard totals.
function diagnose(m,mode,tripped){
 const power=m.PowerInfo
 const outputs=rows(m.production??m.Production)
 const stopped=m.IsPaused||m.IsProducing===false
 if(m.IsPaused)return ['Gepauzeerd','']
 if(!stopped)return [m.IsProducing?'Actief':'Status onbekend','']
 if(power?.CircuitID===-1||power?.CircuitGroupID===-1)return ['Geen stroomaansluiting','']
 if(tripped.has(power?.CircuitGroupID))return ['Zekering uitgevallen','#'+power.CircuitGroupID]
 if(power?.HasPower===false)return ['Geen stroom','']
 const full=rows(m.OutputInventory).concat(mode==='extractor'?outputs:[]).find(i=>Number.isFinite(i.MaxAmount)&&i.MaxAmount>0&&i.Amount>=i.MaxAmount)
 if(full)return ['Uitvoerbuffer vol',[label(full.Name),full.Amount+'/'+full.MaxAmount].join(' ')]
 const inputs=rows(m.ingredients??m.Ingredients)
 const missing=Array.isArray(m.InputInventory)?inputs.filter(i=>i.Name&&!m.InputInventory.some(s=>s?.Name===i.Name&&s.Amount>0)).map(i=>label(i.Name)):[]
 if(missing.length)return ['Controleer invoer',missing.join(', ')]
 if(mode==='factory'&&(m.Recipe===''||m.Recipe==='None'))return ['Geen recept geselecteerd','']
 return ['Oorzaak onbekend',mode==='extractor'?'Controleer stroom en uitvoer':'Controleer invoer, stroom en uitvoer']
}
const feeds={getPower:'Stroom',getFactory:'Productie',getExtractor:'Winning',getStorageInv:'Opslag',getGenerators:'Generatoren',getTrains:'Treinen',getVehicles:'Voertuigen',getDrone:'Drones',getResourceSink:'AWESOME Sink',getSpaceElevator:'Ruimtelift'}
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
 await Promise.all([collect(),collect(),collect()])
 if(name!==await session()||!Object.keys(data).length)throw Error()
 const products=new Map(),types=new Map(),issues=new Map()
 function item(it){
  const key=label(it.ClassName)||label(it.Name)
  if(!products.has(key))products.set(key,{name:label(it.Name)||key,made:0,used:0,max:0,stock:0})
  return products.get(key)
 }
 const machines=[]
 const tripped=new Set((data.getPower??[]).filter(g=>g.FuseTriggered&&Number.isFinite(g.CircuitGroupID)).map(g=>g.CircuitGroupID))
 for(const [feed,mode] of [['getFactory','factory'],['getExtractor','extractor']])for(const m of data[feed]??[]){
  const type=label(m.Name)||label(m.ClassName)||'Onbekend'
  if(!types.has(type))types.set(type,{name:type,count:0,active:0,paused:0,power:0})
  const t=types.get(type)
  t.count++
  if(m.IsPaused)t.paused++
  else if(m.IsProducing)t.active++
  const [reason,detail]=diagnose(m,mode,tripped)
  const {x,y,z}=m.location??{}
  const position=Number.isFinite(x)&&Number.isFinite(y)?{x,y,z:Number.isFinite(z)?z:null}:null
  machines.push({id:siteId(m,mode),name:type,recipe:label(m.Recipe)||label(rows(m.production??m.Production)[0]?.Name),
   position,reason,detail,state:m.IsPaused?'Gepauzeerd':m.IsProducing?'Actief':m.IsProducing===false?'Inactief':'Status onbekend'})
  if(m.IsProducing===false||m.IsPaused){
   const key=JSON.stringify([type,reason,detail])
   if(!issues.has(key))issues.set(key,{type,reason,detail,count:0})
   issues.get(key).count++
  }
  t.power+=num(m.PowerInfo?.PowerConsumed)
  for(const out of rows(m.production??m.Production)){
   const r=item(out)
   r.made+=num(out.CurrentProd)
   r.max+=num(out.MaxProd)
  }
  for(const input of rows(m.ingredients??m.Ingredients))item(input).used+=num(input.CurrentConsumed)
 }
 for(const store of data.getStorageInv??[])for(const stack of rows(store.Inventory))item(stack).stock+=num(stack.Amount)
 const grids=data.getPower?.map(g=>({id:num(g.CircuitGroupID),made:num(g.PowerProduction),used:num(g.PowerConsumed),capacity:num(g.PowerCapacity),peak:num(g.PowerMaxConsumed),trip:g.FuseTriggered===true,battery:num(g.BatteryCapacity)>0?num(g.BatteryPercent):null}))
 return {session:name,missing,machines,issues:[...issues.values()],grids,at:Date.now(),products:[...products.values()],types:[...types.values()],
  storage:data.getStorageInv?.length,generators:data.getGenerators?.length,trains:data.getTrains?.length,derailed:data.getTrains?.filter(t=>t.Derailed).length,vehicles:data.getVehicles?.length,drones:data.getDrone?.length,
  coupons:data.getResourceSink?.reduce((sum,s)=>sum+num(s.NumCoupon),0),
  elevator:data.getSpaceElevator?.flatMap(e=>rows(e.CurrentPhase).map(p=>({name:label(p.Name),left:num(p.RemainingCost),total:num(p.TotalCost)})))}
}
