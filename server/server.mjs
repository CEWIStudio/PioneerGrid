import {modelLibrary} from './modelLibrary.mjs'
import {teams} from './teams.mjs'
import {isIPv4} from 'node:net'
import {fleet,exploration} from './fleet.mjs'
import {liveScene} from './livelink.mjs'
import {journeys} from './journeys.mjs'
import {history} from './history.mjs'
import {dashboard} from './monitor.mjs'
import Fastify from 'fastify'
import cookies from '@fastify/cookie'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import {hash,verify} from '@node-rs/argon2'
import {TOTP,Secret} from 'otpauth'
import QR from 'qrcode'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,createHash,createCipheriv,createDecipheriv} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'

process.umask(0o077)
const db=new DatabaseSync('/data/accounts.sqlite')
db.exec(`
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users(
 name TEXT PRIMARY KEY, digest TEXT NOT NULL, secret BLOB NOT NULL,
 counter INTEGER NOT NULL, recovery TEXT NOT NULL, revision INTEGER DEFAULT 0, doc TEXT);
`)
const keyFile='/keys/totp'
if(!existsSync(keyFile)){
 if(db.prepare('SELECT 1 FROM users LIMIT 1').get())throw Error('Missing MFA key')
 writeFileSync(keyFile,randomBytes(32),{flag:'wx'})
}
const key=readFileSync(keyFile)
function encrypt(name,secret){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
 cipher.setAAD(Buffer.from(name))
 return Buffer.concat([iv,cipher.update(secret),cipher.final(),cipher.getAuthTag()])
}
function decrypt({name,secret}){
 const c=createDecipheriv('aes-256-gcm',key,secret.slice(0,12))
 c.setAAD(Buffer.from(name))
 c.setAuthTag(secret.slice(-16))
 return Buffer.concat([c.update(secret.slice(12,-16)),c.final()]).toString()
}
const random=()=>randomBytes(32).toString('hex')
const digest=s=>createHash('sha256').update(s).digest('hex')
const params={memoryCost:65536,timeCost:3,parallelism:1}
const dummy=await hash(random(),params)
const app=Fastify({bodyLimit:12*1024*1024,requestTimeout:30000})
await app.register(cookies)
await app.register(helmet,{hsts:false})
await app.register(rateLimit,{max:240,timeWindow:60000,keyGenerator:req=>{
 const session=sessions.get(req.cookies?.sid)
 return session&&session.until>Date.now()?'user:'+session.name:req.ip
}})
const auth={bodyLimit:2048,config:{rateLimit:{max:10,timeWindow:60000}}}
const sessions=new Map(),pending=new Map(),challenges=new Map()
setInterval(()=>{
 for(const map of [sessions,pending,challenges])for(const [id,v] of map)if(v.until<=Date.now())map.delete(id)
},60000).unref()
const external=process.env.PIONEERGRID_ORIGIN?new URL(process.env.PIONEERGRID_ORIGIN):null
if(external&&(external.protocol!=='https:'||external.origin!==process.env.PIONEERGRID_ORIGIN))throw Error('Gebruik voor PIONEERGRID_ORIGIN een HTTPS-origin zonder pad.')
const cookie={httpOnly:true,sameSite:'strict',path:'/api'}
const deny=(reply,status=401)=>reply.code(status).send({error:'Aanmelding of code ongeldig.'})
const find=name=>db.prepare('SELECT name,digest,secret,counter,recovery FROM users WHERE name=?').get(name)
const totp=(name,secret)=>new TOTP({issuer:'PioneerGrid',label:name,secret,period:30,digits:6})
function checkCode(otp,token){
 if(!/^\d{6}$/.test(token))return -1
 const timestamp=Date.now(),delta=otp.validate({token,timestamp,window:1})
 return delta===null?-1:Math.floor(timestamp/30000)+delta
}
function startSession(req,reply,name){
 sessions.delete(req.cookies.sid)
 const id=random()
 sessions.set(id,{name,until:Date.now()+8*3600000})
 reply.setCookie('sid',id,{...cookie,secure:req.headers.host===external?.host})
}
app.addHook('onRequest',async(req,reply)=>{
 reply.header('Cache-Control','no-store')
 const host=req.headers.host
 const remote=external&&host===external.host
 if((!remote&&!['127.0.0.1:'+process.env.PORT_PUBLIC,'localhost:'+process.env.PORT_PUBLIC].includes(host))||
 req.headers['x-pioneergrid']!=='1'||(req.method!=='GET'&&req.headers.origin!==(remote?external.origin:'http://'+host)))
 return deny(reply,403)
 if(['/api/login','/api/mfa','/api/enrol','/api/confirm'].includes(req.url))return
 const session=sessions.get(req.cookies.sid)
 if(!session||session.until<=Date.now())return deny(reply)
 req.account=session.name
 req.until=session.until
})
app.setErrorHandler((err,req,reply)=>{
 if(err.message==='Je hebt hiervoor geen rechten.'||err.message==='Ongeldig gedeeld fabrieksplan.')return reply.code(err.statusCode).send({error:err.message})
 const status=err.statusCode||500
 reply.code(status).send({error:status===429?'Te veel pogingen. Wacht een minuut.':'Verzoek mislukt.'})
})
modelLibrary(app,db)
const valid=b=>b&&typeof b.name==='string'&&/^[a-z0-9._-]{3,32}$/.test(b.name)&&typeof b.password==='string'&&b.password.length>=15&&b.password.length<=200
async function enrol(reply,name,passwordHash,recovery){
 const token=random(),secret=new Secret({size:20}).base32
 const qr=await QR.toDataURL(totp(name,secret).toString(),{width:240,margin:2})
 pending.set(token,{name,passwordHash,secret,recovery,until:Date.now()+600000,attempts:0})
 return {token,secret,qr}
}
app.post('/api/enrol',auth,async(req,reply)=>{
 if(!valid(req.body))return deny(reply,400)
 const {name,password}=req.body
 const passwordHash=await hash(password,params)
 if(find(name))return reply.code(409).send({error:'Kies een andere profielnaam.'})
 return enrol(reply,name,passwordHash)
})
app.post('/api/confirm',auth,async(req,reply)=>{
 const {token,code}=req.body??{}
 const p=pending.get(token)
 if(!p||p.until<=Date.now()||++p.attempts>6||typeof code!=='string')return deny(reply)
 const counter=checkCode(totp(p.name,p.secret),code)
 if(counter<0)return deny(reply)
 pending.delete(token)
 const codes=Array.from({length:8},()=>randomBytes(10).toString('hex'))
 const args=[encrypt(p.name,p.secret),counter,JSON.stringify(codes.map(digest)),p.name]
 if(p.recovery){
  const u=find(p.name)
  if(!JSON.parse(u.recovery).includes(p.recovery))return deny(reply)
  db.prepare('UPDATE users SET secret=?,counter=?,recovery=? WHERE name=?').run(...args)
  for(const [id,v] of sessions)if(v.name===p.name)sessions.delete(id)
 }else if(!db.prepare('INSERT OR IGNORE INTO users(secret,counter,recovery,name,digest) VALUES(?,?,?,?,?)').run(...args,p.passwordHash).changes)return deny(reply,409)
 startSession(req,reply,p.name)
 return {codes}
})
app.post('/api/login',auth,async(req,reply)=>{
 challenges.delete(req.cookies.challenge)
 reply.clearCookie('challenge',cookie)
 if(!valid(req.body))return deny(reply)
 const {name,password}=req.body
 const ok=await verify(find(name)?.digest??dummy,password)
 const u=find(name)
 if(!ok||!u)return deny(reply)
 const token=random()
 challenges.set(token,{name,until:Date.now()+300000,attempts:0})
 reply.setCookie('challenge',token,{...cookie,secure:req.headers.host===external?.host,maxAge:300})
 return {mfa:true}
})
app.post('/api/mfa',auth,async(req,reply)=>{
 const id=req.cookies.challenge
 const challenge=challenges.get(id)
 const {name,code}=req.body??{}
 if(!challenge||challenge.until<=Date.now()||challenge.name!==name||challenge.attempts>=5){
  return reply.code(410).send({error:'Verificatie verlopen. Meld je opnieuw aan.'})
 }
 challenge.attempts++
 if(typeof code!=='string')return deny(reply)
 const u=find(name)
 const recovery=JSON.parse(u.recovery).includes(digest(code))
 const counter=checkCode(totp(name,decrypt(u)),code)
 if(!recovery&&counter<=u.counter)return deny(reply)
 challenges.delete(id)
 reply.clearCookie('challenge',cookie)
 if(recovery)return enrol(reply,name,u.digest,digest(code))
 db.prepare('UPDATE users SET counter=? WHERE name=?').run(counter,name)
 startSession(req,reply,name)
 return {ok:true}
})
app.post('/api/logout',async(req,reply)=>{
 sessions.delete(req.cookies.sid)
 reply.clearCookie('sid',cookie)
 return {ok:true}
})
// Only fixed read-only FRM resources are reachable. Never forward cookies or
// credentials to the host, follow redirects or accept a client-supplied URL.
const frm=new URL(process.env.FRM_URL||'http://host.docker.internal:8080')
if(!['http:','https:'].includes(frm.protocol)||frm.username||frm.password||frm.pathname!=='/'||frm.search||frm.hash)
 throw Error('FRM_URL moet een http(s)-adres zonder pad of inloggegevens zijn')
const allowed=new Set((process.env.FRM_ALLOWED||'').split(',').map(s=>s.trim()).filter(Boolean))
function validEndpoint(value){
 if(value===undefined)return true
 const {ip,port}=value??{}
 if(typeof ip!=='string'||!isIPv4(ip)||!Number.isInteger(port)||port<1||port>65535)return false
 const [a,b]=ip.split('.').map(Number)
 return a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127)
}
function origin(value){
 if(value===undefined)return frm.origin
 if(!validEndpoint(value))return null
 const address=value.ip+':'+value.port
 return !allowed.size||allowed.has(address)?'http://'+address:null
}
const sharing=teams(db,app,validEndpoint)
const savedEndpoint=db.prepare("SELECT json_extract(w.value,'$.id') id,json_extract(w.value,'$.frm') endpoint,json_extract(w.value,'$.onlineId') identity FROM users,json_each(users.doc,'$.worlds') w WHERE users.name=? AND json_extract(w.value,'$.id')=coalesce(?,json_extract(users.doc,'$.active'))")
function source(req,id=req.headers['x-pioneergrid-world']){
 const member=sharing.access(req.account,id)
 const row=savedEndpoint.get(member?.owner??req.account,member?.world??id??null)
 if(!row)throw Error()
 const endpoint=row.endpoint?JSON.parse(row.endpoint):undefined
 const url=origin(endpoint)
 // A tab can still have an older profile while a save is in flight.
 const expected=req.headers['x-pioneergrid-source']
 if(!url||(!member&&expected&&expected!==(endpoint?endpoint.ip+':'+endpoint.port:'default')))throw Error()
 return {url,key:JSON.stringify([req.account,id??row.id,url]),owner:member?.owner??req.account,world:row.id,identity:row.identity}
}
async function read(url,path,headers){
 const response=await fetch(url+'/'+path,{headers,redirect:'error',signal:AbortSignal.timeout(6000)})
 if(!response.ok||!response.body)throw Error()
 let bytes=0
 const chunks=[]
 for await(const chunk of response.body){
  bytes+=chunk.length
  if(bytes>(path==='getSessionInfo'?65536:path==='api/getPioneerGridScene'?64*1024*1024:16*1024*1024))throw Error()
  chunks.push(chunk)
 }
 return JSON.parse(Buffer.concat(chunks).toString())
}
async function liveSession(monitor){
 const data=await monitor('getSessionInfo')
 const name=(Array.isArray(data)?data[0]:data)?.SessionName
 if(typeof name!=='string'||!name.trim()||name.length>256)throw Error()
 return name
}
app.post('/api/frm/test',{bodyLimit:512,config:{rateLimit:{max:8,timeWindow:60000}}},async(req,reply)=>{
 const {world,endpoint}=req.body??{}
 if(typeof world!=='string'||world.startsWith('shared-')||!savedEndpoint.get(req.account,world))return reply.code(400).send({error:'Sla de wereld eerst op.'})
 const url=origin(endpoint)
 if(!url)return reply.code(400).send({error:'Gebruik een toegestaan privé-IPv4-adres en een poort van 1 t/m 65535. Controleer ook FRM_ALLOWED op de server.'})
 try{
  return {session:await liveSession(path=>read(url,path))}
 }catch{return reply.code(503).send({error:'Geen actieve FRM-sessie gevonden. Controleer het adres, de firewall en /frm http start in de spelchat.'})}
})
app.get('/api/drone-times',{config:{rateLimit:{max:10,timeWindow:60000}}},async(req,reply)=>{
 try{
  const {url}=source(req)
  const monitor=path=>read(url,path)
  const session=await liveSession(monitor)
  const stations=await monitor('getDroneStation')
  if(!Array.isArray(stations)||session!==await liveSession(monitor))throw Error()
  const at=Date.now()
  const trips=[]
  for(const s of stations){
   const match=/^(\d+):([0-5]\d):([0-5]\d)$/.exec(s?.AvgRndTrip)
   if(!match||typeof s.Name!=='string'||typeof s.PairedStation!=='string'||!s.PairedStation||s.PairedStation==='None')continue
   const seconds=Number(match[1])*3600+Number(match[2])*60+Number(match[3])
   if(seconds>0&&Number.isSafeInteger(seconds))trips.push({station:s.Name.slice(0,128),destination:s.PairedStation.slice(0,128),seconds,session,at})
  }
  return {session,trips}
 }catch{return reply.code(503).send({error:'Geen dronegegevens. Controleer de FRM-verbinding van deze wereld en laad je save.'})}
})
app.get('/api/frm',{config:{rateLimit:{max:12,timeWindow:60000}}},async(req,reply)=>{
 try{
  const {url}=source(req)
  const monitor=path=>read(url,path)
  const session=await liveSession(monitor)
  const [records,players]=await Promise.all([
   monitor('getSchematics'),
   req.query.hub==='1'?monitor('getPlayer').catch(()=>null):undefined
  ])
  if(!Array.isArray(records)||!records.length||session!==await liveSession(monitor))throw Error()
  const ids=records.filter(o=>o.Purchased===true).map(o=>o.ClassName||o.ID).filter(id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,180}_C$/.test(id))
  if(!ids.length)throw Error()
  const hub=records.filter(o=>['Tutorial','Milestone'].includes(o.Type)&&Number.isInteger(o.TechTier)&&o.TechTier>=0&&o.TechTier<=9)
  const tier=hub.reduce((n,o)=>o.Purchased===true||o.Locked===false&&o.LockedPhase!==true&&o.LockedTutorial!==true?Math.max(n,o.TechTier):n,-1)
  const group=hub.filter(o=>o.TechTier===tier)
  const milestones=hub.map(o=>({
   id:o.ClassName||o.ID,name:o.Name,tier:o.TechTier,done:o.Purchased===true,
   locked:o.Locked!==false||o.LockedPhase===true||o.LockedTutorial===true||o.DepLocked===true,
   costs:Array.isArray(o.Cost)?o.Cost.map(c=>({
    name:c.Name,total:Number.isFinite(c.TotalCost)?c.TotalCost:null,
    left:o.Purchased===true?0:Number.isFinite(c.RemainingCost)&&c.RemainingCost>=0?c.RemainingCost:null
   })):[]
  })).sort((a,b)=>a.tier-b.tier||String(a.tier?a.id:a.name).localeCompare(String(b.tier?b.id:b.name),'en',{numeric:true}))
  // Only expose online players' totals for materials used in HUB milestones.
  const materials=new Set(milestones.flatMap(m=>m.costs.map(c=>c.name)))
  const bags=Array.isArray(players)?players.filter(p=>p?.Online===true).map(p=>{
   const counts=new Map()
   if(!Array.isArray(p.Inventory)||p.Inventory.some(i=>!i?.Name||!Number.isFinite(i.Amount)))return null
   for(const i of p.Inventory)if(materials.has(i.Name))counts.set(i.Name,(counts.get(i.Name)??0)+i.Amount)
   return {id:digest(String(p.ID||p.Name)),name:String(p.Name||'Speler').slice(0,100),items:Object.fromEntries(counts),
    location:Number.isFinite(p.location?.x)&&Number.isFinite(p.location?.y)?{x:p.location.x,y:p.location.y}:undefined}
  }).filter(Boolean):players===undefined?undefined:null
  return {session,ids,milestones,bags,tier:tier<0?undefined:tier,done:group.filter(o=>o.Purchased===true).length,total:group.length}
 }catch{return reply.code(503).send({error:'Geen actieve FRM-sessie. Controleer de mod en het ingestelde FRM-adres.'})}
})
const discover=exploration(db,app,source)
fleet(app,source,read,liveSession,discover,liveScene(read))
const checkTracking=journeys(db,app,source,read,discover)
const snapshots=new Map()
setInterval(()=>{for(const [key,d] of snapshots)if(!d.refresh&&Date.now()-(d.snapshot?.at??0)>30000)snapshots.delete(key)},30000).unref()
history(db,app,(req,id)=>{
 try{return snapshots.get(source(req,id).key)?.snapshot}catch{return undefined}
})
app.get('/api/dashboard',{config:{rateLimit:{max:18,timeWindow:60000}}},async(req,reply)=>{
 try{
  const s=source(req)
  const {url,key}=s
  const monitor=path=>read(url,path)
  const state=snapshots.get(key)??{}
  snapshots.set(key,state)
  if(state.snapshot&&Date.now()-state.snapshot.at<4000)return state.snapshot
  state.refresh??=dashboard(monitor,()=>liveSession(monitor)).finally(()=>{state.refresh=undefined})
  const result=await state.refresh
  const info=await monitor('getSessionInfo')
  const record=Array.isArray(info)?info[0]:info
  if(result.session!==record?.SessionName||!discover(s,result.session,record.Seed,[]))throw Error()
  const seconds=record.TotalPlayDuration
  const snapshot={...result,playSeconds:Number.isFinite(seconds)&&seconds>=0?Math.floor(seconds):null,paused:record.IsPaused===true}
  state.snapshot=snapshot
  discover.remember(s,'dashboard',snapshot)
  return snapshot
 }catch{return reply.code(503).send({error:'Geen actieve FRM-sessie.'})}
})
app.get('/api/profile',async req=>{
 const {revision}=db.prepare('SELECT revision FROM users WHERE name=?').get(req.account)
 return {name:req.account,revision,doc:sharing.view(req.account),expiresIn:req.until-Date.now()}
})
app.put('/api/profile',async(req,reply)=>{
 const {name,revision,doc}=req.body??{}
 if(req.account!==name||!Number.isSafeInteger(revision))return deny(reply,400)
 const response=sharing.save(name,revision,doc)
 checkTracking(req.account)
 return response
})
await app.listen({host:'0.0.0.0',port:3000})
