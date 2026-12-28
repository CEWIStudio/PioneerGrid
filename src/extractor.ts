import * as T from 'three'
import {atPixel,focal} from './filmGate'

// Only the moving innards and exposed piston ends need to be rebuilt.
// Outer collars, rails and pipes remain part of the fixed environment.
export function installations(scene:T.Scene,wear:T.Texture){
 const metal=(color:number,roughness:number,metalness=.7)=>{
  const m=new T.MeshStandardMaterial({color,roughness,metalness,roughnessMap:wear,map:wear,bumpMap:wear,bumpScale:.1})
  m.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    float patina=texture2D(map,vMapUv*1.8).r;
    diffuseColor.rgb*=.5+.7*patina;
   `)
  }
  return m
 }
 wear.wrapS=wear.wrapT=T.RepeatWrapping
 const graphite=metal(0x28272a,.85),shadow=metal(0x090c10,.9,.42)
 const steel=metal(0x696b70,.72),bright=metal(0xadaba3,.58),paint=metal(0xd0701a,.61,.41)
 const amber=metal(0xff9f29,.58,.24)
 const ironTrim=metal(0x474440,.78)
 const tau=2*Math.PI
 function mount(x:number,y:number,d:number){
  const root=new T.Group()
  root.position.copy(atPixel(x,y,d))
  root.scale.setScalar(d/focal)
  root.lookAt(0,0,0)
  scene.add(root)
  return root
 }
 function cylinder(parent:T.Object3D,r:number,h:number,y:number,material:T.Material,segments=48){
  const part=new T.Mesh(new T.CylinderGeometry(r,r,h,segments),material)
  part.position.y=y;parent.add(part)
  return part
 }
 function disc(parent:T.Object3D,r:number,h:number,z:number,material:T.Material,segments=48){
  const part=cylinder(parent,r,h,0,material,segments)
  part.rotation.x=Math.PI/2;part.position.z=z
  return part
 }
 function ring(parent:T.Object3D,r:number,tube:number,z:number,m:T.Material){
  const mesh=new T.Mesh(new T.TorusGeometry(r,tube,8,72),m)
  mesh.position.z=z;parent.add(mesh)
 }
 function turbine(x:number,y:number,d:number,r:number,tilt:number){
  const housing=mount(x,y,d)
  const frame=new T.Group()
  housing.add(frame)
  frame.rotation.set(0,tilt,-.095,'ZXY')
  frame.scale.setScalar(r/68)
  disc(frame,68,6,-5,shadow)
  ring(frame,67,2.4,-1,graphite)
  ring(frame,64,.78,1,steel)
  const rotor=new T.Group()
  frame.add(rotor)
  const vane=new T.BoxGeometry(35,8,2.2)
  for(let i=0;i<18;i++){
   const a=tau*i/18
   const blade=new T.Mesh(vane,i%6===0?paint:steel)
   blade.position.set(45*Math.cos(a),45*Math.sin(a),1.3)
   blade.rotation.set(.94,0,a+.27,'ZXY')
   rotor.add(blade)
  }
  ring(rotor,55,.8,4,ironTrim)
  disc(rotor,34,6,3,graphite)
  ring(rotor,32,1.3,6,steel)
  disc(rotor,27,3,7,shadow)
  disc(rotor,20,3,9,steel)
  disc(rotor,16,2,11,graphite)
  disc(rotor,9,3,12,steel,6)
  for(let i=0;i<9;i++){
   const a=i*tau/9
   disc(rotor,1.9,1.7,9,i===0?amber:bright,6).position.set(24*Math.cos(a),24*Math.sin(a),9)
  }
  return rotor
 }
 const front=turbine(375,356,16,69,-.71)
 const rear=turbine(879,480,32,21,-.58)
 function ram(x:number,y:number,distance:number,r:number,lean:number,phase:number){
  const base=mount(x,y,distance)
  const axis=new T.Group()
  base.add(axis)
  axis.rotation.set(.46,0,-lean,'ZXY')
  axis.scale.setScalar(r)
  cylinder(axis,1,.25,-.22,graphite)
  cylinder(axis,1.02,.051,-.1,steel)
  cylinder(axis,.94,.06,-.05,shadow)
  const piston=new T.Group()
  axis.add(piston)
  cylinder(piston,.61,1.13,-.54,bright)
  cylinder(piston,.85,.23,.05,graphite)
  cylinder(piston,.87,.054,.15,steel)
  cylinder(piston,.82,.055,.194,paint)
  cylinder(piston,.52,.025,.23,amber)
  cylinder(piston,.32,.025,.255,graphite,6)
  return {piston,phase}
 }
 const rods=[ram(603,182,17,22,.415,0),ram(664,221,17,19,.58,Math.PI),
  ram(613,265,16,17,.47,Math.PI),ram(669,295,16,17,.62,0),
  ram(936,397,32,7,.45,1.2),ram(958,408,32,7,.57,1.2+Math.PI)]
 return (time:number)=>{
  front.rotation.z=-time*1.38
  rear.rotation.z=-time*1.38+.6
  for(const {piston,phase} of rods){
   const crank=time*2.76+phase
   piston.position.y=.30*(1-Math.cos(crank))+.028*(1-Math.cos(2*crank))
  }
 }
}
