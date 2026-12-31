import type {Building3D,Line3D,Point3D} from './factoryScene.ts'

export type Finish={material:string,swatch:string,finish:string,primary?:string,secondary?:string}
export type Shape=Finish & {
 kind:string,pitch:number,roll:number,scale:Point3D,size:Point3D,offset:Point3D,rise:number
}
export type LiveFrame={rows:unknown[],scanMs:number}

const paint=(value:string)=>/^[a-f0-9]{6}$/i.test(value)?'#'+value:undefined
const label=(s:string)=>s==='None'?'':s.replace(/^(Desc_|Build_|FoundationMaterial_|SwatchDesc_)/,'').replace(/_C$/,'').replaceAll('_',' ')

export function decodeScene(frame:LiveFrame,sites:Building3D[]){
 const matches=new Map(sites.map(s=>[s.id.slice(s.id.indexOf('-')+1),s]))
 const parts:Building3D[]=[], lines:Line3D[]=[], machines=new Map<string,Building3D>()
 let skipped=0
 for(const row of frame.rows){
  if(!Array.isArray(row)||row.length!==26||![0,1,2,19,20,21,22,23].every(i=>typeof row[i]==='string')
    ||!row.slice(3,19).every(Number.isFinite)||!Array.isArray(row[25])){
   skipped++
   continue
  }
  const [id,className,kind,x,y,z,pitch,rotation,roll,sx,sy,sz,w,d,h,ox,oy,oz,rise,material,swatch,finish,c1,c2,speed,coords]=row
  const shape:Shape={kind,pitch,roll,rise,scale:{x:sx,y:sy,z:sz},size:{x:w,y:d,z:h},offset:{x:ox,y:oy,z:oz},
   material:label(material),swatch:label(swatch),finish:label(finish),primary:paint(c1),secondary:paint(c2)}
  if(['belt','pipe','lift'].includes(kind)){
   if(coords.length<6||coords.length%3||!coords.every(Number.isFinite)){skipped++;continue}
   const path:Point3D[]=[]
   for(let i=0;i<coords.length;i+=3)path.push({x:coords[i],y:coords[i+1],z:coords[i+2]})
   lines.push({id,path,start:path[0],end:path.at(-1)!,lift:kind==='lift',pipe:kind==='pipe',shape,
    speed:Number.isFinite(speed)&&speed>0?speed:null})
   continue
  }
  const machine=matches.get(id)
  const pose={className,x,y,z,rotation,shape}
  if(machine)machines.set(machine.id,{...machine,...pose})
  else parts.push({...pose,id:'part-'+id,name:label(className),mode:kind})
 }
 return {parts,lines,machines,skipped}
}
