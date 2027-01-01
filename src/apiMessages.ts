import messages from './translations.json' with {type:'json'}

// Existing widgets and offline snapshots use dictionary keys. Only convert
// API labels, never player names, resource names or arbitrary FRM details.
const keys=new Map(Object.entries(messages).map(([key,row])=>[row[0],key]))
keys.set('Stopped','Stilstaand')
export function apiMessageKey(text:string){
 return keys.get(text)??text
}

type Row={state?:string,reason?:string,detail?:string}
type ResponseLabels={
 session?:string,message?:string,missing?:string[],
 machines?:Row[],issues?:Row[],sites?:Row[],vehicles?:Row[]
}
export function localizeResponse(path:string,data:ResponseLabels|null){
 if(!data)return
 const feed=path.startsWith('last?feed=')?path.slice(10):path.split('?')[0]
 if(feed==='journeys'&&data.message){
  data.message=data.message==='Another game session is active. Waiting for '+data.session
   ?'Andere spelsessie actief. Wachten op '+data.session:apiMessageKey(data.message)
 }
 if(feed==='dashboard'&&data.missing)data.missing=data.missing.map(apiMessageKey)
 const groups=feed==='dashboard'?[data.machines,data.issues]:feed==='sites'?[data.sites]:feed==='fleet'?[data.vehicles]:[]
 for(const rows of groups)for(const row of rows??[]){
  if(row.state)row.state=apiMessageKey(row.state)
  if(row.reason)row.reason=apiMessageKey(row.reason)
  if(row.reason==='Oorzaak onbekend'&&row.detail)row.detail=apiMessageKey(row.detail)
 }
}
