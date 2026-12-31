import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'

const limit=64*1024*1024
const format='model/gltf-binary'
export function standaloneGLB(b){
 try{
  if(!Buffer.isBuffer(b)||b.length>limit||b.readUInt32LE(0)!==0x46546c67||
     b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length||b.readUInt32LE(16)!==0x4e4f534a)return false
  const end=20+b.readUInt32LE(12)
  if(end%4||end>8*1024*1024||b.readUInt32LE(end+4)!==0x004e4942||end+8+b.readUInt32LE(end)!==b.length)return false
  const doc=JSON.parse(b.toString('utf8',20,end), (key,value)=>{
   if(key==='uri')throw Error()
   return value
  })
  return doc.asset?.version==='2.0'&&Array.isArray(doc.meshes)&&doc.meshes.length>0&&
   Array.isArray(doc.buffers)&&doc.buffers.length===1&&doc.buffers[0].byteLength>0&&
   Math.ceil(doc.buffers[0].byteLength/4)*4===b.length-end-8
 }catch{return false}
}

export function modelLibrary(app,accounts,path='/models/library.sqlite'){
 const db=new DatabaseSync(path)
 db.exec('CREATE TABLE IF NOT EXISTS models (name TEXT PRIMARY KEY, version TEXT NOT NULL, data BLOB NOT NULL)')
 app.addHook('onClose',async()=>db.close())
 const owner=accounts.prepare('SELECT name FROM users ORDER BY rowid LIMIT 1')
 const admin=req=>req.account===(process.env.PIONEERGRID_MODEL_ADMIN?.trim().toLowerCase()||owner.get()?.name)
 const list=db.prepare('SELECT name,version FROM models ORDER BY name')
 const get=db.prepare('SELECT data FROM models WHERE name=? AND version=?')
 const put=db.prepare('INSERT INTO models VALUES (?,?,?) ON CONFLICT(name) DO UPDATE SET data=excluded.data,version=excluded.version')
 const remove=db.prepare('DELETE FROM models WHERE name=? AND version=?')
 const previous=db.prepare('SELECT version FROM models WHERE name=?')
 const usage=db.prepare('SELECT coalesce(sum(length(data)),0) AS bytes FROM models WHERE name<>?')
 app.addContentTypeParser(format,{parseAs:'buffer',bodyLimit:limit},(req,body,done)=>done(null,body))
 app.get('/api/models',async req=>({admin:admin(req),models:list.all()}))
 app.get('/api/models/:name',async(req,reply)=>{
  const row=get.get(req.params.name,String(req.query.version||''))
  if(!row)return reply.code(404).send({})
  return reply.type(format).send(Buffer.from(row.data))
 })
 const guard=async(req,reply)=>{
  if(!admin(req))return reply.code(403).send({})
  if(!/^[a-z0-9]{1,100}$/.test(req.params.name))return reply.code(400).send({})
 }
 app.put('/api/models/:name',{onRequest:guard,bodyLimit:limit},async(req,reply)=>{
  const name=req.params.name
  if(!standaloneGLB(req.body))return reply.code(422).send({})
  const version=createHash('sha256').update(req.body).digest('hex')
  const old=previous.get(name)?.version
  if(version===old)return {version}
  if((old??'')!==String(req.query.version||''))return reply.code(409).send({})
  if(usage.get(name).bytes+req.body.length>2*1024**3)return reply.code(507).send({})
  put.run(name,version,req.body)
  return {version}
 })
 app.delete('/api/models/:name',{onRequest:guard},async(req,reply)=>{
  if(!remove.run(req.params.name,String(req.query.version||'')).changes)return reply.code(409).send({})
  return {ok:true}
 })
}
