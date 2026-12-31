import {readLayout} from './layoutSave'
self.onmessage=async({data}:MessageEvent<File>)=>{
 try{
  if(data.size>128*1024*1024)throw Error()
  self.postMessage(readLayout(await data.arrayBuffer()))
 }catch{self.postMessage(null)}
}
