import {parse} from '../src/network.ts'
import {randomUUID} from 'node:crypto'
import {isDeepStrictEqual as equal} from 'node:util'
const roles=['viewer','editor','admin']
const fail=(statusCode,message)=>{throw Object.assign(Error(message),{statusCode})}
const denied=()=>fail(403,'Je hebt hiervoor geen rechten.')
const conflict=()=>fail(409,'De opgeslagen versie is gewijzigd.')
const fields=w=>({items:w.items,routes:w.routes??[],progress:w.progress})
const bytes=doc=>Buffer.byteLength(JSON.stringify(doc))
export function teams(db,app,validEndpoint){
 db.exec(`CREATE TABLE IF NOT EXISTS members(
  owner TEXT NOT NULL,world TEXT NOT NULL,member TEXT NOT NULL,role TEXT NOT NULL,
  token TEXT UNIQUE NOT NULL,accepted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(owner,world,member));
  CREATE INDEX IF NOT EXISTS memberships ON members(member,accepted);`)
 const account=db.prepare('SELECT revision,doc FROM users WHERE name=?')
 const load=name=>JSON.parse(account.get(name)?.doc??'null')??{worlds:[],active:''}
 const own=(owner,world)=>load(owner).worlds.find(w=>w.id===world&&!w.id.startsWith('shared-'))
 const membership=db.prepare('SELECT * FROM members WHERE owner=? AND world=? AND member=?')
 const joined=db.prepare('SELECT * FROM members WHERE member=? AND accepted=1')
 const bump=db.prepare('UPDATE users SET revision=revision+1 WHERE name=?')
 const bumpTeam=db.prepare('UPDATE users SET revision=revision+1 WHERE name IN (SELECT member FROM members WHERE owner=? AND world=? AND accepted=1 AND member<>?)')
 const link=db.prepare('SELECT * FROM members WHERE member=? AND token=? AND accepted=1')
 function access(name,id){
  if(typeof id!=='string'||!id.startsWith('shared-'))return
  const m=link.get(name,id.slice(7))
  if(!m)denied()
  return m
 }
 function view(name){
  const doc=load(name)
  const prefs=new Map(doc.worlds.map(w=>[w.id,w]))
  doc.worlds=doc.worlds.filter(w=>!w.id.startsWith('shared-'))
  for(const m of joined.all(name)){
   const w=own(m.owner,m.world)
   if(!w)continue
   const id='shared-'+m.token,p=prefs.get(id)
   doc.worlds.push({id,name:w.name,owner:m.owner,sharedId:m.world,role:m.role,...fields(w),widgets:p?.widgets,mapLayer:p?.mapLayer,layers:p?.layers,
    active:w.items.some(f=>f.id===p?.active)?p.active:w.active})
  }
  if(!doc.worlds.some(w=>w.id===doc.active))doc.active=doc.worlds[0]?.id??''
  return doc.worlds.length?doc:null
 }
 function valid(w){
  return typeof w?.id==='string'&&w.id.length>0&&typeof w.name==='string'&&validEndpoint(w.frm)&&
   Array.isArray(w.items)&&w.items.some(f=>f?.id===w.active)&&w.items.every(f=>typeof f?.id==='string'&&typeof f.raw==='string'&&typeof f.name==='string')&&
   new Set(w.items.map(f=>f.id)).size===w.items.length&&Array.isArray(w.progress?.alts)&&(!w.routes||Array.isArray(w.routes))
 }
 function write(name,doc){
  if(bytes(doc)>11*1024*1024)fail(413,'Profiel te groot.')
  db.prepare('UPDATE users SET doc=?,revision=revision+1 WHERE name=?').run(JSON.stringify(doc),name)
 }
 function save(name,revision,doc){
  if(account.get(name)?.revision!==revision)conflict()
  if(doc?.language!==undefined&&!['nl','en','de','es'].includes(doc.language))fail(400,'Ongeldige taal.')
  if(!Array.isArray(doc?.worlds)||!doc.worlds.every(valid)||!doc.worlds.some(w=>w.id===doc.active)||
    new Set(doc.worlds.map(w=>w.id)).size!==doc.worlds.length)fail(400,'Ongeldig profiel.')
  const previous=load(name)
  db.exec('BEGIN IMMEDIATE')
  try{
   for(const old of previous.worlds){
    if(old.id.startsWith('shared-'))continue
    const next=doc.worlds.find(w=>w.id===old.id)
    if(!next){
     bumpTeam.run(name,old.id,name)
     db.prepare('DELETE FROM members WHERE owner=? AND world=?').run(name,old.id)
    }else if(!equal(fields(old),fields(next))||old.name!==next.name)bumpTeam.run(name,old.id,name)
   }
   doc.worlds=doc.worlds.map(w=>{
    const m=access(name,w.id)
    if(!m){delete w.role;delete w.owner;delete w.sharedId;return w}
    const parent=load(m.owner),base=parent.worlds.find(s=>s.id===m.world)
    if(!base||w.frm!==undefined||base.name!==w.name||w.owner!==m.owner||w.role!==m.role||w.sharedId!==m.world)denied()
    if(!equal(fields(base),fields(w))){
     if(m.role==='viewer')denied()
     if(m.role!=='admin'&&(!equal(base.progress,w.progress)||base.items.some(f=>!w.items.some(g=>g.id===f.id))))denied()
     try{
      for(const f of w.items)if(f.raw)parse(f.raw)
      for(const r of w.routes??[]){
       if(typeof r.item!=='string'||typeof r.id!=='string'||![r.source,r.target].every(id=>w.items.some(f=>f.id===id)))throw Error()
      }
      if(!Number.isInteger(w.progress.tier)||[w.progress.milestones,w.progress.alts,w.progress.research].some(a=>a!==undefined&&!Array.isArray(a)))throw Error()
     }catch{fail(400,'Ongeldig gedeeld fabrieksplan.')}
     Object.assign(base,fields(w))
     if(!w.items.some(f=>f.id===base.active))base.active=w.items[0].id
     write(m.owner,parent)
     bumpTeam.run(m.owner,m.world,name)
    }
    return {id:w.id,active:w.active,widgets:w.widgets,mapLayer:w.mapLayer,layers:w.layers}
   })
   write(name,doc)
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  return {revision:revision+1}
 }
 const options={bodyLimit:1024,config:{rateLimit:{max:40,timeWindow:60000}}}
 app.get('/api/team',options,async req=>{
  const name=req.account
  const roster=db.prepare(`SELECT owner,world,member,role,accepted FROM members AS a WHERE owner=? OR member=? OR EXISTS
   (SELECT 1 FROM members b WHERE b.owner=a.owner AND b.world=a.world AND b.accepted=1 AND b.member=? AND b.role='admin')`).all(name,name,name)
  const titles=new Map()
  return roster.map(m=>{
   if(!titles.has(m.owner))titles.set(m.owner,new Map(load(m.owner).worlds.map(w=>[w.id,w.name])))
   return {...m,title:titles.get(m.owner).get(m.world)}
  })
 })
 app.post('/api/team',options,async(req,reply)=>{
  const {action,owner,world,member,role}=req.body??{},name=req.account
  const bad=(code,error)=>reply.code(code).send({error})
  if(![owner,world,member].every(x=>typeof x==='string'&&x.length<=120)||member===owner)return bad(400,'Controleer de gebruikersnaam.')
  const actor=membership.get(owner,world,name)
  const admin=actor?.accepted&&actor.role==='admin'
  const current=membership.get(owner,world,member)
  if(['accept','decline','leave'].includes(action)){
   if(member!==name||!current||!!current.accepted!==(action==='leave'))return bad(403,'Geen geldige uitnodiging.')
   if(action==='accept')db.prepare('UPDATE members SET accepted=1 WHERE token=?').run(current.token)
   else db.prepare('DELETE FROM members WHERE token=?').run(current.token)
  }else{
   if(name!==owner&&(!admin||current?.role==='admin'||role==='admin'))return bad(403,'Geen beheerrechten.')
   if(!own(owner,world))return bad(404,'Wereld niet gevonden.')
   if(action==='remove'&&current)db.prepare('DELETE FROM members WHERE token=?').run(current.token)
   else if(action==='role'&&current&&roles.includes(role))db.prepare('UPDATE members SET role=? WHERE token=?').run(role,current.token)
   else if(action==='invite'&&roles.includes(role)){
    if(current)return bad(409,'Deze speler is al uitgenodigd of lid.')
    if(!account.get(member))return bad(404,'Deze speler heeft nog geen PioneerGrid-profiel op deze server.')
    db.prepare('INSERT INTO members(owner,world,member,role,token) VALUES(?,?,?,?,?)').run(owner,world,member,role,randomUUID())
   }else return bad(400,'Ongeldige actie.')
  }
  if(current?.accepted||action==='accept')bump.run(member)
  return {ok:true}
 })
 app.get('/api/revision',{config:{rateLimit:{max:60,timeWindow:60000}}},async req=>({revision:account.get(req.account).revision}))
 return {access,save,view}
}
