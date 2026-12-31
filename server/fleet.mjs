import {diagnose,machineState,trippedCircuits} from './diagnosis.mjs'
import {createHash} from 'node:crypto'
const hash=parts=>createHash('sha256').update(JSON.stringify(parts)).digest('hex')
const label=v=>typeof v==='string'?v.trim().slice(0,128):''
const list=v=>Array.isArray(v)?v:[]
const stopName=v=>['None','No Station','Waypoint'].includes(label(v))?'':label(v)

export function cargo(v,train){
 const wagons=train?list(v.Vehicles).filter(w=>w&&!/locomotive/i.test(w.ClassName||w.Name)):[v]
 const totals=new Map()
 let missing=!wagons.length
 for(const car of wagons){
  if(!Array.isArray(car.Inventory)||(!car.Inventory.length&&car.PayloadMass>0))missing=true
  for(const stack of list(car.Inventory)){
   const name=label(stack?.Name)||label(stack?.ClassName)
   if(!name||!Number.isFinite(stack?.Amount)){missing=true;continue}
   if(stack.Amount>0)totals.set(name,(totals.get(name)??0)+stack.Amount)
  }
 }
 if(train&&v.PayloadMass>0&&!totals.size)missing=true
 return {items:Array.from(totals,([name,amount])=>({name,amount})),missing}
}

export function marker(v,mode){
 const train=mode==='train'
 const {x,y}=v?.location??{}
 if(!label(v?.ID)||!Number.isFinite(x)||!Number.isFinite(y))return
 if(!train&&!/truck/i.test([v.ClassName,v.ID,v.Name].join(' ')))return
 const path=list(train?v.TimeTable:v.Route)
 const index=train?v.TimeTableIndex:v.NextStopIndex??path.findIndex(p=>p?.IsNextStop)
 const stops=path.map(p=>train?stopName(p?.StationName):p?.IsStation===false?'':stopName(p?.Name))
 let next=''
 if(Number.isInteger(index)&&index>=0&&index<path.length){
  next=stops.slice(index).find(Boolean)||stops.find(Boolean)||''
 }
 next||=stopName(train?v.TrainStation:v.NextStop)
 const docked=train?v.Docking==='TDS_Docked':v.IsCurrentlyDocking===true
 const speed=Number.isFinite(v.ForwardSpeed)?Math.abs(v.ForwardSpeed):null
 return {id:mode+'-'+v.ID,mode,name:label(v.Name)||label(v.ID),x,y,speed,
  state:v.Derailed?'Ontspoord':docked?'Aan het laden of lossen':speed===null?'':speed<0.1?'Stilstaand':'Onderweg',
  next:v.Derailed||(!train&&v.Autopilot===false)?'':next,stops:stops.filter(Boolean),cargo:cargo(v,train)}
}

const number=n=>Number.isFinite(n)?n:null
export function siteId(v,mode){
 const name=label(v.Name)||label(v.ClassName)||label(v.ID)||mode
 const {x,y,z}=v.location??{}
 return mode+'-'+(v.ID||[name,x,y,z].join('/'))
}
export function conveyorLines(values,lift){
 const point=p=>[p?.x,p?.y,p?.z].every(Number.isFinite)?{x:p.x,y:p.y,z:p.z}:null
 return list(values).flatMap(b=>{
  const start=point(b?.location0),end=point(b?.location1)
  if(!start||!end||!label(b.ID))return []
  const samples=list(b.SplineData).map(point).filter(Boolean)
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
  if(samples.length&&dist(samples[0],end)<dist(samples[0],start))samples.reverse()
  const path=samples.length&&dist(start,samples[0])<200&&dist(end,samples.at(-1))<200
   ?[start,...samples.filter(p=>dist(p,start)>1&&dist(p,end)>1),end]:undefined
  return [{id:label(b.ID),lift,start,end,speed:number(b.ItemsPerMinute),...(path&&path.length>2?{path}:{})}]
 })
}
export function site(v,mode,tripped){
 const {x,y,z}=v?.location??{}
 if(!Number.isFinite(x)||!Number.isFinite(y)||mode==='player'&&v.Online!==true)return
 const name=label(v.Name)||label(v.ClassName)||label(v.ID)||mode
 const base={mode,name,x,y,z:number(z),id:siteId(v,mode)}
 if(mode!=='player'&&v.ClassName)base.className=label(v.ClassName)
 if(mode!=='player'&&Number.isFinite(v.location.rotation))base.rotation=v.location.rotation
 if(mode==='player'||mode==='storage')return {...base,cargo:cargo(v,false)}
 const rates=(items,key)=>list(items).filter(i=>label(i?.Name)).map(i=>({name:label(i.Name),rate:number(i[key])}))
 const [reason,detail]=diagnose(v,mode,tripped)
 return {...base,recipe:label(v.Recipe),state:machineState(v),reason,detail,
  power:number(v.PowerInfo?.PowerConsumed),capacity:number(v.ProductionCapacity),
  made:rates(v.production??v.Production,'CurrentProd'),used:rates(v.ingredients??v.Ingredients,'CurrentConsumed'),
  input:cargo({Inventory:v.InputInventory},false),output:cargo({Inventory:v.OutputInventory},false)}
}

// Store only unique visited grid cells. No player names, inventories or timestamps.
export function exploration(db,app,source){
 db.exec(`CREATE TABLE IF NOT EXISTS discovered(
  seq INTEGER PRIMARY KEY AUTOINCREMENT, scope TEXT NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL,
  UNIQUE(scope,x,y));
  CREATE INDEX IF NOT EXISTS discovery_updates ON discovered(scope,seq);
  CREATE TABLE IF NOT EXISTS exploration_session(scope TEXT PRIMARY KEY,identity TEXT NOT NULL)`)
 const attach=db.prepare('INSERT OR IGNORE INTO exploration_session VALUES(?,?)')
 const linked=db.prepare('SELECT identity FROM exploration_session WHERE scope=?')
 const insert=db.prepare('INSERT OR IGNORE INTO discovered(scope,x,y) VALUES(?,?,?)')
 const page=db.prepare('SELECT seq,x,y FROM discovered WHERE scope=? AND seq>? ORDER BY seq LIMIT 5000')
 const binding=s=>hash([s.owner,s.world,s.url])
 const identity=s=>s.identity||linked.get(binding(s))?.identity
 const scope=(s,id)=>hash([s.owner,s.world,id])
 app.get('/api/exploration',{config:{rateLimit:{max:90,timeWindow:60000}}},async(req,reply)=>{
  try{
   const s=source(req),id=identity(s)
   if(!id)return {scope:'',points:[],cursor:0}
   const key=scope(s,id)
   const since=req.query.scope===key&&/^\d{1,15}$/.test(req.query.since)?Number(req.query.since):0
   const rows=page.all(key,since)
   return {scope:key,points:rows.map(r=>[r.x,r.y]),cursor:rows.at(-1)?.seq??since,more:rows.length===5000}
  }catch{return reply.code(409).send({error:'Geen toegang tot deze wereld.'})}
 })
 db.exec('CREATE TABLE IF NOT EXISTS last_map_data(scope TEXT,feed TEXT,payload TEXT,at INTEGER,PRIMARY KEY(scope,feed))')
 const write=db.prepare('INSERT OR REPLACE INTO last_map_data VALUES(?,?,?,?)')
 const get=db.prepare('SELECT * FROM last_map_data WHERE scope=? AND feed=?')
 function remember(s,feed,value){
  write.run(scope(s,identity(s)||binding(s)),feed,JSON.stringify(value),Date.now())
 }
 app.get('/api/last',async(req,reply)=>{
  try{
   const s=source(req)
   const row=get.get(scope(s,identity(s)||binding(s)),req.query.feed)
   return row?{...JSON.parse(row.payload),offlineAt:row.at}:{empty:true}
  }catch{return reply.code(403).send({error:'Geen toegang.'})}
 })
 function discover(s,session,seed,players){
  const id=hash([s.url,session,String(seed??'')])
  if(!identity(s))attach.run(binding(s),id)
  if(identity(s)!==id)return false
  const key=scope(s,id)
  const positions=[]
  for(const p of players){
   const {x,y}=p?.location??{}
   if(p?.Online!==true||!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>600000||Math.abs(y)>600000)continue
   positions.push(site({...p,Inventory:undefined},'player'))
   insert.run(key,Math.round(x/2500)*2500,Math.round(y/2500)*2500)
  }
  if(positions.length)remember(s,'fleet',{session,vehicles:positions,missing:[],matching:true})
  return true
 }
 return Object.assign(discover,{remember})
}

export function fleet(app,source,read,liveSession,discover,scene){
 const pending=new Map()
 async function collect(s){
  const monitor=path=>read(s.url,path)
  async function sessionInfo(){
   const data=await monitor('getSessionInfo')
   const record=Array.isArray(data)?data[0]:data
   if(!label(record?.SessionName))throw Error()
   return {session:record.SessionName,seed:String(record.Seed??'')}
  }
  const {session,seed}=await sessionInfo()
  const feeds=await Promise.allSettled(['getTrains','getVehicles','getPlayer'].map(monitor))
  const after=await sessionInfo()
  if(session!==after.session||seed!==after.seed)throw Error()
  const matching=discover(s,session,seed,list(feeds[2].value))
  const vehicles=[],missing=[]
  for(const [i,feed] of feeds.entries()){
   const mode=['train','truck','player'][i]
   if(feed.status!=='fulfilled'||!Array.isArray(feed.value)){missing.push(mode);continue}
   for(const v of feed.value){
    const row=mode==='player'?site(v,mode):marker(v,mode)
    if(row)vehicles.push(row)
   }
  }
  if(missing.length===feeds.length)throw Error()
  return {session,vehicles,missing,matching}
 }
 app.get('/api/sites',{config:{rateLimit:{max:20,timeWindow:60000}}},async(req,reply)=>{
  try{
   const s=source(req)
   const monitor=path=>read(s.url,path)
   const info=await monitor('getSessionInfo')
   const record=Array.isArray(info)?info[0]:info
   const session=record?.SessionName
   if(!label(session))throw Error()
   const geometry=req.query.geometry==='1'
   const paths=['getFactory','getExtractor','getStorageInv','getGenerators','getPower']
   const [feeds,geometryData]=await Promise.all([
    Promise.allSettled(paths.map(monitor)),
    geometry&&scene?scene(s.url).catch(()=>null):null
   ])
   const lines=geometry&&!geometryData?await Promise.allSettled(['getBelts','getLifts'].map(monitor)):[]
   const tripped=trippedCircuits(feeds.pop().value)
   const end=await monitor('getSessionInfo')
   const after=Array.isArray(end)?end[0]:end
   if(session!==after?.SessionName||record.Seed!==after.Seed)throw Error()
   const sites=[],missing=[]
   for(const [i,feed] of feeds.entries()){
    const mode=['factory','extractor','storage','generator'][i]
    if(feed.status!=='fulfilled'||!Array.isArray(feed.value)){missing.push(mode);continue}
    for(const v of feed.value){
     const row=site(v,mode,tripped)
     if(row)sites.push(row)
    }
   }
   const result={session,sites,missing}
   if(!discover(s,session,record.Seed,[]))throw Error()
   if(missing.length===0)discover.remember(s,'sites',result)
   if(geometryData)return {...result,scene:geometryData}
   if(geometry)return {...result,lines:lines.flatMap((f,i)=>conveyorLines(f.value,i===1)),incomplete:lines.some(f=>!Array.isArray(f.value))}
   return result
  }catch{return reply.code(503).send({error:'Geen actuele gebouwposities.'})}
 })
 app.get('/api/fleet',{config:{rateLimit:{max:90,timeWindow:60000}}},async(req,reply)=>{
  try{
   const s=source(req),key=s.key
   if(!pending.has(key))pending.set(key,collect(s).finally(()=>pending.delete(key)))
   return await pending.get(key)
  }catch{return reply.code(503).send({error:'Geen actuele FRM-posities.'})}
 })
}
