import type {Shape} from './liveScene.ts'
export type Point3D={x:number,y:number,z:number}
export type Foundation=Point3D&{height:number,rotation:number}
export type Layout={session:string,sites:Building3D[],lines:Line3D[],tiles:Foundation[]}
export type Line3D={pipe?:boolean,shape?:Shape,path?:Point3D[],id:string,lift:boolean,start:Point3D,end:Point3D,speed:number|null}
export type Building3D={shape?:Shape,className?:string,id:string,name:string,x:number,y:number,z:number|null,mode:string,rotation?:number,state?:string,reason?:string,recipe?:string,power?:number|null,made?:{name:string,rate:number|null}[],cargo?:{items:{name:string,amount:number}[]}}
export const hues:Record<string,string>={Actief:'#61ebc0',Inactief:'#ff696a',Gepauzeerd:'#ffc45c',Opslag:'#c8abff'}
export const hue=(b:Building3D)=>hues[b.mode==='storage'?'Opslag':b.state??'']??'#b5c5d6'
export function levels(sites:Building3D[]){
 const result:number[]=[]
 for(const z of sites.map(v=>v.z).filter((z):z is number=>z!==null).sort((a,b)=>a-b)){
  if(!result.length||z-result[result.length-1]>=400)result.push(z)
 }
 return result
}
export function floorAt(z:number,floors:number[]){
 let i=0
 while(i+1<floors.length&&z>=floors[i+1])i++
 return i
}
export function example(){
 const sites:Building3D[]=[],lines:Line3D[]=[]
 for(let floor=0;floor<3;floor++){
  for(let row=0;row<3;row++){
   const y=(row-1)*1550,z=floor*1400
   for(let col=0;col<4;col++){
    const x=(col-1.5)*1550
    const name=[['Miner Mk.1','Smelter','Constructor','Storage Container'],['Smelter','Constructor','Constructor','Storage Container'],['Constructor','Assembler','Assembler','Storage Container']][floor][col]
    const mode=col===3?'storage':name.startsWith('Miner')?'extractor':'factory'
    const state=mode==='storage'?'':row===1&&col===1&&floor===1?'Inactief':row===2&&floor===2?'Gepauzeerd':'Actief'
    sites.push({x,y,z,id:'D'+sites.length,name,mode,state,reason:state==='Inactief'?'Geen stroom':''})
    if(col)lines.push({id:'B'+lines.length,lift:false,speed:120,start:{x:x-1550,y,z:z+125},end:{x,y,z:z+125}})
   }
   lines.push({id:'B'+lines.length,lift:false,speed:120,start:{x:-2825,y,z:z+125},end:{x:-2325,y,z:z+125}})
   if(floor)lines.push({id:'L'+lines.length,lift:true,speed:120,start:{x:-2825,y,z:z-1275},end:{x:-2825,y,z:z+125}})
  }
 }
 return {sites,lines}
}
