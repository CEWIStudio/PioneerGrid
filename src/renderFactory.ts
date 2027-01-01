import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {buildingKey} from './modelLibrary'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {floorAt,hue,type Building3D,type Line3D,type Point3D,type Foundation} from './factoryScene'

type Part={matrix:T.Matrix4,color:string,id:string}
export function renderer(canvas:HTMLCanvasElement,pick:(id:string)=>void){
 const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 gl.setPixelRatio(Math.min(window.devicePixelRatio,2))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.5,50000)
 const controls=new OrbitControls(camera,canvas)
 controls.maxPolarAngle=Math.PI*.49
 controls.minDistance=4
 controls.zoomToCursor=true
 const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(gl)
 const reflection=pmrem.fromScene(room,.06)
 scene.environment=reflection.texture
 scene.environmentIntensity=.58
 room.dispose();pmrem.dispose()
 gl.shadowMap.type=T.PCFShadowMap
 gl.shadowMap.autoUpdate=false
 const sun=new T.DirectionalLight(0xffedd6,2.65)
 sun.shadow.mapSize.set(2048,2048)
 sun.shadow.normalBias=.045
 sun.shadow.bias=-.00015
 sun.shadow.radius=2
 sun.position.set(45,70,25)
 scene.add(sun,sun.target,new T.HemisphereLight(0xdcecff,0x8496aa,1.05))
 const grid=new T.GridHelper(4000,500,0x527286,0x294158)
 grid.material.transparent=true
 grid.material.opacity=.52
 scene.add(grid)
 const box=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,16)
 const panel=new RoundedBoxGeometry(1,1,1,1,.075)
 const metal=new T.MeshStandardMaterial({roughness:.42,metalness:.45})
 const glow=new T.MeshBasicMaterial()
 const batches=[{geometry:box,material:metal},{geometry:tube,material:metal},{geometry:box,material:glow},{geometry:panel,material:metal}]
 const meshes:T.InstancedMesh[]=[]
 const models=new Map<string,T.Group>()
 function release(group:T.Group){
  group.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   o.geometry.dispose()
   for(const material of [o.material].flat()){
    for(const tex of Object.values(material))if(tex instanceof T.Texture)tex.dispose()
    material.dispose()
   }
  })
 }
 let disposed=false
 async function loadModel(key:string,file:File,validateOnly=false){
  if(file.size>64*1024*1024)throw Error()
  const buffer=await file.arrayBuffer()
  if(new DataView(buffer).getUint32(0,true)!==0x46546c67)throw Error()
  const manager=new T.LoadingManager()
  manager.setURLModifier(url=>{
   if(!/^(blob:|data:)/.test(url))throw Error()
   return url
  })
  const {scene:group}=await new GLTFLoader(manager).parseAsync(buffer,'')
  const bounds=new T.Box3().setFromObject(group)
  if(disposed||bounds.isEmpty()){release(group);throw Error()}
  if(validateOnly){release(group);return}
  const old=models.get(key)
  if(old)release(old)
  models.set(key,group)
 }
 const selection=new T.Box3Helper(new T.Box3(),0xffc463)
 scene.add(selection)
 selection.visible=false
 let center=new T.Vector3(),size=60,frame=0,lastGap=0
 function draw(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;gl.render(scene,camera)})
 }
 function fit(top=false){
  controls.target.copy(center)
  camera.position.copy(center).addScaledVector(new T.Vector3(...(top?[0,1,.001]:[1,.85,1.35])).normalize(),size*1.62/Math.min(1,camera.aspect))
  controls.update()
  draw()
 }
 function resize(){
  const {clientWidth:w,clientHeight:h}=canvas
  if(!w||!h)return
  gl.setSize(w,h,false)
  camera.aspect=w/h
  camera.updateProjectionMatrix()
  draw()
 }
 resize()
 const observer=new ResizeObserver(resize)
 observer.observe(canvas)
 controls.addEventListener('change',draw)
 const ray=new T.Raycaster()
 let start=[0,0]
 canvas.onpointerdown=e=>{start=[e.clientX,e.clientY]}
 canvas.onclick=e=>{
  if(Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
  const r=canvas.getBoundingClientRect()
  ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera)
  const hit=ray.intersectObjects(meshes,false)[0]
  pick(hit?hit.object.userData.ids[hit.instanceId!]:'')
 }
 function clear(){
  for(const m of meshes){scene.remove(m);m.dispose()}
  meshes.length=0
 }
 function update(sites:Building3D[],lines:Line3D[],floors:number[],gap:number,selected:string,reframe:boolean,demo:boolean,tiles:Foundation[]){
  clear()
  const bounds=new T.Box3(),highlight=new T.Box3()
  const parts:Part[][]=batches.map(()=>[])
  const detail=sites.length<=650
  const stacked=demo&&sites.some(s=>s.z!==sites[0].z)
  const obj=new T.Object3D()
  const pos=(p:Point3D)=>new T.Vector3(p.x/100,(p.z-(floors[0]??0))/100+floorAt(p.z+1,floors)*gap,p.y/100)
  function add(id:string,kind:number,color:string){
   obj.updateMatrix()
   const matrix=obj.matrix.clone()
   parts[kind].push({id,color,matrix})
   if(id===selected)highlight.union(new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5)).applyMatrix4(matrix))
  }
  const dark='#202832',steel='#697584',paint='#f18923',trim='#e1e5df'
  let ground=Infinity
  for(const t of tiles){
   obj.position.copy(pos({...t,z:t.z+t.height*50}))
   obj.position.y-=t.height/2
   ground=Math.min(ground,obj.position.y-t.height/2)
   obj.rotation.set(0,-t.rotation*Math.PI/180,0)
   obj.scale.set(7.98,t.height,7.98)
   add('',0,'#495766')
   obj.position.y+=t.height/2
   obj.scale.set(7.86,.04,7.86)
   add('',0,'#71808b')
  }
  const copies=new Map<T.Group,{id:string,matrix:T.Matrix4}[]>()
  for(const s of sites){
   const origin=pos({...s,z:s.z!})
   bounds.expandByPoint(origin)
   bounds.expandByPoint(origin.clone().add(new T.Vector3(0,9,0)))
   const shape=s.shape
   const rad=Math.PI/180
   // Unreal XYZ becomes Three XZY. Yaw, pitch and roll are intrinsic rotations.
   const orientation=new T.Quaternion().setFromEuler(new T.Euler((shape?.roll??0)*rad,-(s.rotation??0)*rad,(shape?.pitch??0)*rad,'YZX'))
   const scale=shape?new T.Vector3(shape.scale.x,shape.scale.z,shape.scale.y):new T.Vector3(1,1,1)
   const paint=shape?.primary||'#f18923',trim=shape?.secondary||'#e1e5df'
   function part(color:string,x:number,y:number,z:number,w:number,h:number,d:number,kind=0,tilt=0){
    obj.quaternion.copy(orientation)
    obj.position.set(x,y,z).multiply(scale).applyQuaternion(orientation).add(origin)
    obj.scale.set(w,h,d).multiply(scale)
    if(tilt)obj.rotateZ(tilt)
    add(s.id,kind,color)
   }
   if(demo){
    bounds.expandByPoint(origin.clone().add(new T.Vector3(-7.75,-1.1,-7.75)))
    bounds.expandByPoint(origin.clone().add(new T.Vector3(7.75,s.mode==='extractor'?12:9,7.75)))
    part('#35404c',0,-.55,0,15.47,.8,15.47)
    for(const x of [-3.875,3.875])for(const z of [-3.875,3.875]){
     part('#717982',x,-.15,z,7.69,.2,7.69)
     part('#59636c',x,-.04,z,7.33,.04,7.33)
     for(const side of [-1,1])part(dark,x+side*3.35,-.01,z,.14,.04,6.8)
    }
    part('#202c39',0,-.96,0,15.46,.24,15.46)
    part('#273544',0,-.09,0,9,.12,7)
    for(const z of [-5,5])part('#efae41',0,0,z,13,.04,.12)
    if(stacked&&s.z!==floors[0]){
     for(const x of s.x===-2325?[-7.45,7.45]:[7.45])for(const z of s.y===-1550?[-7.45,7.45]:[7.45]){
      part(dark,x,-7.5-gap/2,z,.52,13+gap,.52)
      part(steel,x,-1.48,z,.85,1,.85,3)
     }
    }
   }
   const model=models.get(buildingKey(s))
   if(model){
    if(!copies.has(model))copies.set(model,[])
    copies.get(model)!.push({id:s.id,matrix:new T.Matrix4().compose(origin,orientation,scale)})
    part(hue(s),0,.05,0,5,.1,5,2)
    continue
   }
   if(shape&&s.id.startsWith('part-')){
    const {size,offset,kind,material}=shape
    const x=offset.x/100,y=offset.z/100,z=offset.y/100
    const w=Math.max(.08,size.x/100||1),h=Math.max(.08,size.z/100||1),d=Math.max(.08,size.y/100||1)
    const surface=material+' '+s.name
    const color=/asphalt/i.test(surface)?'#39404b':/concrete/i.test(surface)?'#a4a199':
     /glass|window/i.test(surface)?'#79afc5':shape.primary||(kind==='foundation'?'#606d7a':steel)
    if(/rail(ing)?_|railing|fence/i.test(s.name)&&kind==='wall'){
     for(const side of [-1,0,1])part(color,x,h/2,side*(d-.12)/2,.12,h,.12)
     for(const level of [.45,1])part(trim,x,h*level,z,.14,.12,d)
    }else if(kind==='foundation'&&(/ramp|stair/i.test(s.name)||shape.rise)){
     const rise=shape.rise/100||h
     const steps=/stair/i.test(s.name)?Math.max(3,Math.round(Math.abs(rise)/.22)):1
     if(steps===1){
      part(color,x,y,z,Math.hypot(w,rise),Math.min(.32,h),d,0,-Math.atan2(rise,w))
     }else for(let i=0;i<steps;i++){
      const u=(i+.5)/steps-.5
      part(color,x+u*w,y-u*rise,z,w/steps+.01,.22,d)
     }
    }else if(kind==='wall'&&/door|gate|window|glass|frame/i.test(surface)){
     for(const side of [-1,1])part(color,x,y,z+side*(d-.3)/2,w,h,.3)
     part(color,x,y+h/2-.15,z,w,.3,d)
     if(!/door|gate/i.test(surface))part(color,x,y-h/2+.15,z,w,.3,d)
    }else{
     part(color,x,y,z,Math.max(.05,w-.015),h,Math.max(.05,d-.015))
     if(kind==='foundation'&&shape.secondary&&h>.2){
      // Narrow edge trim leaves the deck in its primary colour.
      for(const side of [-1,1])part(shape.secondary,x+side*(w/2-.055),y+h/2,z,.085,.045,d*.98)
     }
    }
    continue
   }
   if(/ConveyorAttachment/.test(s.name)){
    part(steel,0,1.1,0,3.8,2.2,3.8)
    part(paint,0,2.2,0,3.9,.2,3.9)
    continue
   }
   part(dark,0,.4,0,8,.8,6,detail?3:0)
   const storage=s.mode==='storage',miner=s.mode==='extractor'
   if(storage){
    part('#39434d',0,3.15,0,7.8,4.8,5.6)
    for(let i=-3;i<=3;i++)part(steel,i,3,0,.24,5,5.95)
    part(dark,0,5.6,0,8,.4,6)
    if(detail){
     for(const side of [-1,1]){
      for(const y of [1,5.35])part(paint,0,y,side*3,8.1,.42,.3,3)
      for(const x of [-3.75,3.75])part(paint,x,3,side*2.88,.5,5.6,.6,3)
      part(steel,side*3.94,4.38,0,.24,1.55,4.9,3)
      for(const z of [-1,1])part(dark,side*4.07,4.38,z,.08,.9,1.65)
      part(trim,side*4.13,4.38,0,.08,.7,.14)
     }
     for(let i=-3;i<=3;i++)part(steel,i,5.83,0,.65,.1,5.5)
    }
   }else if(miner){
    part(paint,0,2,0,6,3,5)
    for(const z of [-1.4,1.4])part(steel,-1,6,z,.6,10,.6)
    part(dark,-1,6,0,2,9,2,1)
    part(paint,-1,11,0,3,1,4)
    if(detail){
     for(const z of [-1.76,1.76]){
      for(const x of [-2.18,.18])part(dark,x,6.9,z,.28,7.8,.26)
      for(let j=0;j<4;j++)part(trim,-1,4.2+j*1.78,z,2.8,.19,.19,0,j%2?.64:-.64)
     }
     part(steel,1.45,5,0,.82,4,.82,1)
     part(dark,1.45,7,0,1.2,.36,1.2,1)
     part(dark,-1,11.9,0,1.5,.9,1.5,1)
    }
   }else if(s.mode==='generator'||/smelter|foundry|refinery/i.test(s.name)){
    part(steel,0,3,0,5,5,5,1)
    part(paint,0,4,0,5.3,1.6,5.3,1)
    part(dark,-1,7,0,2.1,4,2.1,1)
    part(trim,-1,8.5,0,2.2,.45,2.2,1)
    if(detail){
     for(const y of [1.1,3.15,4.83,5.55])part(dark,0,y,0,5.52,.23,5.52,1)
     for(const side of [-1,1]){
      part(steel,1.5,4.15,side*1.85,.65,6,.65,1)
      for(const y of [4.5,6.8])part(dark,1.5,y,side*1.85,.9,.28,.9,1)
      part(paint,-2.1,2.8,side*1.8,.68,4,.68,3)
     }
     part(steel,-1,9,0,2.46,.3,2.46,1)
     part('#10151a',-1,9.16,0,1.9,.04,1.9,1)
    }
   }else if(detail){
    const twin=/assembler/i.test(s.name+' '+s.className)
    part(steel,0,1.45,0,7.2,1.4,5.35,3)
    part(dark,0,2.25,0,7.5,.38,5.55)
    part('#333a43',0,2.55,0,3,.32,3,1)
    for(const side of [-1,1]){
     // Offset hydraulic arms frame the open work bed.
     for(const z of twin?[-1.64,1.64]:[0]){
      part(dark,side*2.75,2.75,z,1.82,.7,1.85,1)
      part(paint,side*2.98,4.03,z,1.12,2.9,1.46,3,-side*.22)
      part(dark,side*3.25,5.25,z,1.36,1.48,1.6,3)
      part(paint,side*2.12,5.73,z,3.35,.96,1.34,3,-side*.31)
      part(trim,side*2.12,6.24,z,2.82,.1,1.11,0,-side*.31)
      part(steel,side*.83,4.56,z,.55,1.58,.55,1)
      part(dark,side*.83,3.79,z,.82,.62,.82,1)
      part('#f9b743',side*.83,3.43,z,.46,.23,.46,1)
      part(steel,side*2.06,3.94,z,.31,2.28,.31,1,side*.49)
     }
     for(const x of [-2.96,2.96])part(paint,x,1.55,side*2.64,1.32,1.65,.58,3)
    }
   }else{
    part(steel,0,1.8,0,7,2,5)
    for(const x of [-2.7,2.7]){
     part(paint,x,3,0,1.2,5,5.7)
     part(dark,x,5.6,0,1.4,.4,5.8)
    }
    part(trim,0,5,0,5,.7,2)
    part(dark,0,4,0,2,1.5,2,1)
   }
   for(const x of [-3.75,3.75]){
    part(steel,x,1.9,0,.85,2.65,3.1)
    part('#0b1521',x*1.07,1.85,0,.5,2.15,2.65)
    part('#e7c576',x,3.25,0,1,.15,3.1)
   }
   if(detail)for(const side of [-1,1]){
    if(!storage){
     part('#101722',0,1.6,side*2.76,3.55,1.46,.45)
     for(let i=0;i<4;i++)part(steel,0,1.12+i*.31,side*3,3,.11,.14)
    }
    for(const z of [-2.57,2.57])part(dark,side*3.45,.36,z,1.42,.72,1.14,3)
    for(let i=-3;i<=3;i++)part(i%2?dark:'#ffbf39',side*4.22,3.12,i*.37,.12,.32,.35)
    part(trim,side*4.26,2.84,0,.1,.1,1.9,2)
   }
   part(hue(s),0,.78,0,8.04,.09,6.03,2)
   part(dark,3.5,4,2.6,.19,7,.19)
   part(hue(s),3.5,7.55,2.6,.48,1.48,.48,2)
   part(dark,3.5,8.34,2.6,.56,.14,.56)
  }
  for(const [model,instances] of copies){
   model.updateMatrixWorld(true)
   model.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const mesh=new T.InstancedMesh(o.geometry,o.material,instances.length)
    mesh.userData.ids=instances.map(({id,matrix},i)=>{
     const world=matrix.clone().multiply(o.matrixWorld)
     mesh.setMatrixAt(i,world)
     if(id===selected)highlight.union(new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(world))
     return id
    })
    meshes.push(mesh)
    scene.add(mesh)
   })
  }
  for(const l of lines){
   const path=l.path??[l.start,l.end]
   for(let i=1;i<path.length;i++){
    const a=pos(path[i-1]),b=pos(path[i]),length=a.distanceTo(b)
    if(length<.01)continue
    bounds.expandByPoint(a).expandByPoint(b)
    obj.position.lerpVectors(a,b,.5)
    if(l.lift){
     obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())
     obj.scale.set(2,length,1.5)
     add(l.id,0,l.shape?.primary||paint)
     for(const p of [a,b]){
      obj.position.copy(p)
      obj.scale.set(2.15,1.5,2.1)
      add(l.id,0,steel)
     }
     continue
    }
    if(l.pipe){
     obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())
     obj.scale.set(1.3,length+.025,1.3)
     add(l.id,1,l.shape?.primary||'#cf773c')
     if(i===1||i===path.length-1||i%8===0){
      obj.position.copy(i===1?a:b)
      obj.scale.set(1.48,.22,1.48)
      add(l.id,1,l.shape?.secondary||steel)
     }
     continue
    }
    obj.lookAt(b)
    obj.scale.set(1.95,.42,length+.12)
    add(l.id,0,dark)
    if(lines.length>2500)continue
    if(detail&&lines.length<500&&length>1.5){
     const segments=Math.min(48,Math.ceil(length/.7))
     for(let j=0;j<segments;j++){
      obj.position.lerpVectors(a,b,(j+.5)/segments)
      obj.translateY(.23)
      obj.scale.set(1.56,.075,length/segments-.055)
      add(l.id,0,'#444950')
     }
    }
    for(const side of [-1,1]){
     obj.position.lerpVectors(a,b,.5)
     obj.translateX(side*.86);obj.translateY(.28)
     obj.scale.set(.18,.35,length+.16)
     add(l.id,0,l.shape?.primary||paint)
     obj.translateY(.19)
     obj.scale.set(.2,.07,length+.1)
     add(l.id,0,steel)
    }
   }
  }
  batches.forEach(({geometry,material},i)=>{
   if(!parts[i].length)return
   const mesh=new T.InstancedMesh(geometry,material,parts[i].length)
   mesh.userData.ids=parts[i].map(({matrix,color,id},j)=>{
    mesh.setMatrixAt(j,matrix)
    mesh.setColorAt(j,new T.Color(color))
    return id
   })
   meshes.push(mesh)
   scene.add(mesh)
  })
  selection.visible=!highlight.isEmpty()
  selection.box.copy(highlight).expandByScalar(.35)
  const previous=center.clone(),oldSize=size
  if(!bounds.isEmpty()){
   bounds.getCenter(center)
   size=Math.max(24,bounds.getSize(new T.Vector3()).length())
   grid.position.set(Math.round(center.x/8)*8,Math.min(ground,bounds.min.y)-.1,Math.round(center.z/8)*8)
  }
  gl.shadowMap.enabled=detail&&size<240&&tiles.length<2000&&lines.length<1000
  sun.castShadow=gl.shadowMap.enabled
  if(gl.shadowMap.enabled){
   const span=size*.62+8
   sun.target.position.copy(center)
   sun.position.copy(center).addScaledVector(new T.Vector3(.65,1,.48),size+20)
   Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.5,far:3*size+80})
   sun.shadow.camera.updateProjectionMatrix()
   for(const mesh of meshes)mesh.castShadow=mesh.receiveShadow=mesh.material!==glow
   gl.shadowMap.needsUpdate=true
  }
  if(reframe)fit()
  else if(lastGap!==gap){
   camera.position.sub(controls.target).multiplyScalar(size/oldSize)
   controls.target.add(center.clone().sub(previous))
   camera.position.add(controls.target)
   controls.update()
  }
  lastGap=gap
  draw()
 }
 function removeModel(key:string){
  const group=models.get(key)
  if(group)release(group)
  models.delete(key)
 }
 return {update,fit,loadModel,removeModel,dispose(){
  disposed=true
  models.forEach(release)
  models.clear()
  observer.disconnect();controls.dispose();cancelAnimationFrame(frame);clear()
  reflection.dispose();sun.shadow.dispose();panel.dispose()
  grid.dispose();selection.dispose();box.dispose();tube.dispose();metal.dispose();glow.dispose();gl.dispose()
  canvas.onclick=null;canvas.onpointerdown=null
 }}
}
