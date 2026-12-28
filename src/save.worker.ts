import {readSave} from './readSave'
self.onmessage=async({data}:MessageEvent<File>)=>{
 try{
  if(data.size>128*1024*1024)throw Error()
  self.postMessage(await readSave(new Uint8Array(await data.arrayBuffer())))
 }catch{self.postMessage(null)}
}
