import {cargo} from './fleet.mjs'
import {createHash} from 'node:crypto'
const hash=parts=>createHash('sha256').update(JSON.stringify(parts)).digest('hex')
const label=s=>typeof s==='string'?s.trim().slice(0,128):''

// Project waypoints onto the next actual station. Waypoints can change faster
// than the polling interval and must not be counted as deliveries.
export function observe(v,mode){
 const train=mode==='train'
 if(!label(v?.ID))return
 if(train){
  if(v.Derailed||v.Status==='Manual'||v.SelfDriving&& !['SDLE_NoError','SDLE_LongWaitAtSignal'].includes(v.SelfDriving))return
 }else if(!/truck/i.test([v.ClassName,v.ID,v.Name].join(' '))||v.Autopilot===false)return
 const path=train?v.TimeTable:v.Route
 if(!Array.isArray(path))return
 const index=train?v.TimeTableIndex:v.NextStopIndex??path.findIndex(p=>p?.IsNextStop)
 if(!Number.isInteger(index)||index<0||index>=path.length)return
 const stops=path.map((p,i)=>({i,name:label(train?p?.StationName:p?.Name),guid:label(p?.PathNodeGUID)}))
  .filter(p=>train||path[p.i]?.IsStation!==false&&p.name!=='Waypoint')
 if(stops.length<2||stops.some(p=>!p.name))return
 const next=stops.findIndex(p=>p.i>=index)
 const names=stops.map(p=>p.name)
 return {mode,location:Number.isFinite(v.location?.x)&&Number.isFinite(v.location?.y)?{x:v.location.x,y:v.location.y}:null,cargo:cargo(v,train),id:label(v.ID),name:label(v.Name)||label(v.ID),stops:names,index:Math.max(0,next),
  key:hash([mode,v.ID,stops.map(p=>[p.name,p.guid])])}
}

export function advance(previous,v,second,now){
 const next=step(previous,v,second,now)
 const loc=v.location
 const dt=second-previous?.second
 const stopped=loc&&previous?.loc&&dt>0&&dt<=15&&now-previous.now<=15000&&Math.hypot(loc.x-previous.loc.x,loc.y-previous.loc.y)<100
 next.loc=loc
 next.stationary=stopped?(previous.stationary??0)+dt:0
 next.cargo=v.cargo
 next.completed=null
 next.unloaded=[]
 if(next.start===null)return next
 if(v.cargo.missing||previous.start!==null&&previous.unloaded===null){
  next.unloaded=next.elapsed&&!v.cargo.missing?[]:null
  return next
 }
 if(previous.start===null)return next
 const totals=new Map(previous.unloaded)
 const current=new Map(v.cargo.items.map(i=>[i.name,i.amount]))
 for(const {name,amount} of previous.cargo.items){
  const drop=amount-(current.get(name)??0)
  if(drop>0)totals.set(name,(totals.get(name)??0)+drop)
 }
 if(next.elapsed)next.completed=[...totals]
 else next.unloaded=[...totals]
 return next
}
export function rates(loads){
 let seconds=0,validTrips=0
 const totals=new Map()
 for(const {time,items} of loads){
  if(!items)continue
  seconds+=time
  validTrips++
  for(const [name,n] of items)totals.set(name,(totals.get(name)??0)+n)
 }
 return {validTrips,flows:Array.from(totals,([name,n])=>({name,rate:n*60/seconds}))}
}
function step(previous,v,second,now){
 const next={index:v.index,second,now,count:0,start:null,elapsed:null}
 if(!previous||now-previous.now>15000||second<previous.second||second-previous.second>15)return next
 if(v.index===previous.index)return {...previous,second,now,elapsed:null}
 if(v.index!==(previous.index+1)%v.stops.length||second===previous.second)return next
 if(previous.start===null)return {...next,start:second}
 const count=previous.count+1
 if(count===v.stops.length)return {...next,start:second,elapsed:second-previous.start}
 return {...next,count,start:previous.start}
}

export function journeys(db,app,source,read,discover){
 db.exec(`CREATE TABLE IF NOT EXISTS tracking(
 account TEXT, world TEXT, endpoint TEXT, session TEXT, seed TEXT, enabled INTEGER,
 PRIMARY KEY(account,world));
 CREATE TABLE IF NOT EXISTS vehicle_times(
 scope TEXT, vehicle TEXT, info TEXT, samples TEXT, average REAL, updated INTEGER,
 PRIMARY KEY(scope,vehicle));`)
 const get=db.prepare('SELECT * FROM tracking WHERE account=? AND world=?')
 const save=db.prepare('INSERT OR REPLACE INTO tracking VALUES(?,?,?,?,?,?)')
 const stop=db.prepare('UPDATE tracking SET enabled=0 WHERE account=? AND world=?')
 const list=db.prepare('SELECT * FROM vehicle_times WHERE scope=? ORDER BY updated DESC')
 const recent=db.prepare('SELECT samples,info FROM vehicle_times WHERE scope=? AND vehicle=?')
 const store=db.prepare('INSERT OR REPLACE INTO vehicle_times VALUES(?,?,?,?,?,?)')
 const running=new Map()
 const key=t=>hash([t.account,t.world])
 const scope=t=>hash([t.account,t.world,t.endpoint,t.session,t.seed])
 function halt(t){
  const job=running.get(key(t))
  clearTimeout(job?.timer)
  running.delete(key(t))
  stop.run(t.account,t.world)
 }
 function resolve(t){
  const {url}=source({account:t.account,headers:{}},t.world)
  if(hash(url)!==t.endpoint)throw Error()
  return url
 }
 async function session(url){
  const data=await read(url,'getSessionInfo')
  const s=Array.isArray(data)?data[0]:data
  if(!label(s?.SessionName)||!Number.isFinite(s.TotalPlayDuration))throw Error()
  return {session:s.SessionName,seed:String(s.Seed??''),second:s.TotalPlayDuration,paused:s.IsPaused===true}
 }
 function launch(t){
  const k=key(t),group=scope(t)
  const job={states:new Map(),vehicles:[],message:'Voertuigen ophalen…'}
  running.set(k,job)
  const current=()=>running.get(k)===job
  const matches=s=>s.session===t.session&&s.seed===t.seed
  async function poll(){
   let delay=5000
   try{
    let url
    try{url=resolve(t)}catch{halt(t);return}
    const before=await session(url)
    if(!current())return
    if(!matches(before)){job.states.clear();job.vehicles=[];job.message='Andere spelsessie actief. Wachten op '+t.session;delay=30000;return}
    if(before.paused){job.states.clear();job.vehicles=[];job.message='Spel gepauzeerd';return}
    const [trains,trucks,players]=await Promise.allSettled(['getTrains','getVehicles','getPlayer'].map(path=>read(url,path)))
    const after=await session(url)
    if(!current())return
    if(resolve(t)!==url||!matches(after)||after.paused||after.second<before.second||after.second-before.second>10)throw Error()
    if(players.status==='fulfilled'&&Array.isArray(players.value)){
     discover(source({account:t.account,headers:{}},t.world),after.session,after.seed,players.value)
    }
    const feeds=[trains,trucks]
    const states=new Map(),vehicles=[],missing=[]
    const now=Date.now()
    for(const [i,feed] of feeds.entries()){
     if(feed.status!=='fulfilled'||!Array.isArray(feed.value)){missing.push(i?'vrachtwagens':'treinen');continue}
     for(const raw of feed.value){
      const v=observe(raw,i?'truck':'train')
      if(!v||states.has(v.key))continue
      const state=advance(job.states.get(v.key),v,after.second,now)
      states.set(v.key,state)
      const vehicle=hash([group,v.key])
      const info={mode:v.mode,name:v.name,id:v.id,stops:v.stops}
      vehicles.push({...info,vehicle,stationary:v.location?state.stationary:undefined,next:v.stops[v.index],steps:state.start===null?null:state.count})
      if(state.elapsed>0){
       const row=recent.get(group,vehicle)
       const samples=[...JSON.parse(row?.samples??'[]'),state.elapsed].slice(-20)
       const loads=JSON.parse(row?.info??'{}').loads??[]
       info.loads=[...loads,{time:state.elapsed,items:state.completed}].slice(-20)
       store.run(group,vehicle,JSON.stringify(info),JSON.stringify(samples),samples.reduce((a,b)=>a+b,0)/samples.length,now)
      }
     }
    }
    job.states=states
    job.vehicles=vehicles
    job.message=missing.length?'Geen FRM-gegevens voor '+missing.join(' en '):vehicles.length?'':'Geen voertuigen met een bruikbare route en minstens twee haltes.'
   }catch{
    job.states.clear()
    job.vehicles=[]
    job.message='FRM onderbroken. Nieuwe poging over 30 seconden.'
    delay=30000
   }finally{
    if(current())job.timer=setTimeout(poll,delay).unref()
   }
  }
  void poll()
 }
 for(const t of db.prepare('SELECT * FROM tracking WHERE enabled=1').all())launch(t)
 function status(account,world,url){
  const t=get.get(account,world)
  if(!t||t.endpoint!==hash(url))return {enabled:false,vehicles:[]}
  const job=running.get(key(t))
  const rows=list.all(scope(t)).map(row=>{
   const times=JSON.parse(row.samples)
   const {loads=[],...info}=JSON.parse(row.info)
   return {...info,...rates(loads),vehicle:row.vehicle,seconds:row.average,at:row.updated,count:times.length,last:times.at(-1)}
  })
  const vehicles=new Map(rows.map(v=>[v.vehicle,v]))
  for(const v of job?.vehicles??[])vehicles.set(v.vehicle,{...vehicles.get(v.vehicle),...v})
  return {enabled:!!job,session:t.session,message:job?.message,vehicles:[...vehicles.values()]}
 }
 const config={bodyLimit:512,config:{rateLimit:{max:25,timeWindow:60000}}}
 app.get('/api/online',config,async req=>{
  try{
   const {url}=source(req)
   const {session:name,seed}=await session(url)
   return {session:name,identity:hash([url,name,seed])}
  }catch{return {session:null}}
 })
 app.get('/api/journeys',config,async(req,reply)=>{
  const world=req.headers['x-pioneergrid-world']
  try{return status(req.account,world,source(req).url)}
  catch{return reply.code(409).send({error:'Controleer of deze wereld is opgeslagen.'})}
 })
 app.post('/api/journeys',config,async(req,reply)=>{
  const account=req.account,world=req.headers['x-pioneergrid-world']
  if(world?.startsWith('shared-'))return reply.code(403).send({error:'Alleen de eigenaar beheert de ritregistratie.'})
  if(!world||typeof req.body?.enabled!=='boolean')return reply.code(400).send({error:'Kies een opgeslagen wereld.'})
  try{
   const {url}=source(req)
   if(!req.body.enabled)halt({account,world})
   else {
    const {session:name,seed}=await session(url)
    if(source(req).url!==url)throw Error()
    const endpoint=hash(url)
    const prior=get.get(account,world)
    if(req.body.identity!==undefined){
     if(req.body.identity!==hash([url,name,seed]))throw Error()
     if(prior?.endpoint===endpoint&&prior.enabled===0&&prior.session===name&&prior.seed===seed)return status(account,world,url)
    }
    if(!running.has(key({account,world}))||prior.session!==name||prior.seed!==seed){
     if(prior)halt(prior)
     for(const old of db.prepare('SELECT * FROM tracking WHERE account=? AND endpoint=? AND enabled=1').all(account,endpoint)){
      // Park the previous world for this FRM server. Keep its saved trips.
      if(old.world!==world){
       halt(old)
       save.run(account,old.world,endpoint,old.session,old.seed,2)
      }
     }
     save.run(account,world,endpoint,name,seed,1)
     launch(get.get(account,world))
    }
   }
   return status(account,world,url)
  }catch{return reply.code(503).send({error:'Geen actieve FRM-sessie met speeltijd. Controleer de verbinding van deze save.'})}
 })
 return account=>{
  for(const t of db.prepare('SELECT * FROM tracking WHERE enabled=1 AND account=?').all(account)){
   try{resolve(t)}catch{halt(t)}
  }
 }
}
