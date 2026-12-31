import {Parser} from '@etothepii/satisfactory-file-parser'
import {Vector3,Quaternion} from 'three'
import type {Layout,Point3D} from './factoryScene.ts'
import {headerInfo} from './readSave.ts'

type Transform={rotation:Quaternion,translation:Point3D}
type Knot={properties:Record<string,{value:Point3D}>}
type Actor={instanceName:string,typePath:string,transform?:Transform,
 properties:{mSplineData?:{values:Knot[]},mTopTransform?:{value:Knot}},
 specialProperties?:{buildables?:{typeReference:{pathName:string},instances:{transform:Transform}[]}[]}}
const valid=(p?:Point3D)=>p&&[p.x,p.y,p.z].every(Number.isFinite)
const vec=(p:Point3D)=>new Vector3(p.x,p.y,p.z)
const rotation=(q:Quaternion)=>new Quaternion(q.x,q.y,q.z,q.w).normalize()
function yaw(q:Quaternion){
 const dir=new Vector3(1,0,0).applyQuaternion(rotation(q))
 return Math.atan2(dir.y,dir.x)*180/Math.PI
}
function spline(t:Transform,knots:Knot[]){
 const path:Point3D[]=[]
 const q=rotation(t.rotation),offset=vec(t.translation)
 for(let i=1;i<knots.length;i++){
  const a=knots[i-1].properties,b=knots[i].properties
  const p=a.Location?.value,r=b.Location?.value,u=a.LeaveTangent?.value,v=b.ArriveTangent?.value
  if(!valid(p)||!valid(r)||!valid(u)||!valid(v))return []
  const n=Math.max(2,Math.min(96,Math.ceil(vec(p).distanceTo(vec(r))/75)))
  for(let j=i===1?0:1;j<=n;j++){
   const k=j/n,h=1-k
   const {x,y,z}=vec(p).multiplyScalar((1+2*k)*h*h).addScaledVector(vec(u),k*h*h)
    .addScaledVector(vec(r),(1+2*h)*k*k).addScaledVector(vec(v),-k*k*h).applyQuaternion(q).add(offset)
   path.push({x,y,z})
  }
 }
 return path
}
export function readLayout(buffer:ArrayBuffer):Layout{
 const {session}=headerInfo(new Uint8Array(buffer))
 const save=Parser.ParseSave('Local',buffer)
 const layout:Layout={session,sites:[],lines:[],tiles:[]}
 for(const level of Object.values(save.levels)){
  for(const a of Object.values(level.objects) as unknown as Actor[]){
   for(const group of a.specialProperties?.buildables??[]){
    const match=/Build_Foundation(?:_\w+)?_8x([124])(?:_|\.)/.exec(group.typeReference.pathName)
    if(!match)continue
    for(const {transform:t} of group.instances){
     if(valid(t.translation))layout.tiles.push({...t.translation,rotation:yaw(t.rotation),height:Number(match[1])})
    }
   }
   const t=a.transform
   if(!t||!valid(t.translation))continue
   const type=a.typePath.split('.').pop()!,id=a.instanceName.split('.').pop()!
   const belt=/^Build_Conveyor(Belt|Lift)Mk(\d)/.exec(type)
   if(belt){
    const lift=belt[1]==='Lift'
    const delta=a.properties.mTopTransform?.value?.properties.Translation?.value
    const path=lift&&delta?[t.translation,vec(delta).applyQuaternion(rotation(t.rotation)).add(vec(t.translation))]:spline(t,a.properties.mSplineData?.values??[])
    if(path.length>1)layout.lines.push({id,lift,start:path[0],end:path.at(-1)!,path,speed:[60,120,270,480,780,1200][Number(belt[2])-1]??null})
    continue
   }
   if(!/^Build_(Miner|OilPump|WaterPump|FrackingExtractor|Smelter|Constructor|Assembler|Foundry|Manufacturer|OilRefinery|Packager|Blender|HadronCollider|QuantumEncoder|Converter|Generator|StorageContainer|IndustrialTank|FluidTank|ConveyorAttachment|PipelinePump)/.test(type))continue
   const mode=/Storage|Tank/.test(type)?'storage':/Miner|OilPump|WaterPump|Extractor/.test(type)?'extractor':/Generator/.test(type)?'generator':'factory'
   const name=type.slice(6,-2).replace(/Mk(\d)/,' Mk.$1').replaceAll('_',' ')
   layout.sites.push({...t.translation,id:mode+'-'+id,className:type,name,mode,rotation:yaw(t.rotation)})
  }
 }
 return layout
}
