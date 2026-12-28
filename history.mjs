// Store only server-measured totals, scoped to the logged-in account and world.
export function history(db,app,current){
 db.exec(`CREATE TABLE IF NOT EXISTS trends (
  account TEXT NOT NULL, world TEXT NOT NULL, session TEXT NOT NULL, metric TEXT NOT NULL,
  bucket INTEGER NOT NULL, at INTEGER NOT NULL, made REAL, used REAL, capacity REAL,
  PRIMARY KEY(account,world,session,metric,bucket)) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS trend_age ON trends(at);`)
 const expire=()=>db.prepare('DELETE FROM trends WHERE at<?').run(Date.now()-30*86400000)
 expire()
 setInterval(expire,3600000).unref()
 const insert=db.prepare('INSERT OR IGNORE INTO trends VALUES(?,?,?,?,?,?,?,?,?)')
 const worldExists=db.prepare("SELECT 1 FROM users,json_each(users.doc,'$.worlds') w WHERE users.name=? AND json_extract(w.value,'$.id')=?")
 const config={bodyLimit:4096,config:{rateLimit:{max:30,timeWindow:60000}}}
 app.post('/api/record',config,async(req,reply)=>{
  const {world,session,at}=req.body??{}
  const d=current(req,world)
  if(typeof world!=='string'||!worldExists.get(req.account,world))return reply.code(400).send({error:'Wereld nog niet opgeslagen.'})
  if(!d||session!==d.session||at!==d.at||Date.now()-at>30000)return reply.code(409).send({error:'Wacht op de volgende meting.'})
  const add=(metric,made,used,max,ms)=>insert.run(req.account,world,session,metric,Math.floor(at/ms),at,made,used,max)
  db.exec('BEGIN')
  try{
   if(d.grids?.length){
    const sum=k=>d.grids.reduce((n,g)=>n+g[k],0)
    add('',sum('made'),sum('used'),sum('capacity'),10000)
   }
   if(!d.missing.some(s=>['Winning','Productie'].includes(s))){
    for(const p of d.products)if(p.name&&(p.made||p.used||p.max))add(p.name,p.made,p.used,p.max,60000)
   }
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  return {ok:true}
 })
 app.post('/api/trends',config,async(req,reply)=>{
  const {world,session='',metric='',minutes=60}=req.body??{}
  if(![world,session,metric].every(x=>typeof x==='string')||![10,60,1440,10080,43200].includes(minutes))return reply.code(400).send({error:'Ongeldig tijdvak.'})
  const sessions=db.prepare('SELECT session,max(at) AS last FROM trends WHERE account=? AND world=? GROUP BY session ORDER BY last DESC').all(req.account,world)
  const name=session||sessions[0]?.session||''
  const metrics=db.prepare("SELECT DISTINCT metric FROM trends WHERE account=? AND world=? AND session=? AND metric<>'' ORDER BY metric").all(req.account,world,name).map(r=>r.metric)
  const interval=Math.max(metric?60000:10000,minutes*100)
  const points=db.prepare(`SELECT max(at) AS time,avg(made) AS made,avg(used) AS used,avg(capacity) AS capacity
   FROM trends WHERE account=? AND world=? AND session=? AND metric=? AND bucket>=? AND at>=?
   GROUP BY CAST(at/? AS INTEGER) ORDER BY time`)
  const since=Date.now()-minutes*60000
  return {sessions,metrics,points:points.all(req.account,world,name,metric,Math.floor(since/(metric?60000:10000)),since,interval),interval}
 })
}
