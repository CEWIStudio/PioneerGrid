import * as T from 'three'
import {river} from './basin'
import {cascade} from './cascade'

// The camera and the frame share the same film gate. CSS crops the composite
// as one unit, so moving the pointer and resizing never shift the machinery.
import {width,height,focal} from './filmGate'
export function start(canvas:HTMLCanvasElement,ready:()=>void,failed:()=>void){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
 const camera=new T.PerspectiveCamera(2*Math.atan(height/(2*focal))*180/Math.PI,width/height,.1,120)
 const scene=new T.Scene()
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const textures=new Set<T.Texture>()
 let stopped=false,frame=0,last=0,clock=0,count=0,sample=0
 let quality=1,dirty=true,shown=false
 let updates:((seconds:number)=>void)[]=[]
 function size(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  const factor=Math.min(devicePixelRatio,Math.sqrt(4500000/Math.max(1,w*h)))*quality
  renderer.setSize(Math.max(1,Math.round(w*factor)),Math.max(1,Math.round(h*factor)),false)
  dirty=true
 }
 function render(now:number){
  if(stopped)return
  frame=requestAnimationFrame(render)
  if(document.hidden||now-last<15||reduce.matches&&!dirty)return
  if(!reduce.matches)clock+=Math.min(.08,(now-last)/1000)
  dirty=false;last=now
  updates.forEach(fn=>fn(clock))
  renderer.render(scene,camera)
  if(!shown){shown=true;ready();sample=performance.now()}
  if(!reduce.matches&&++count>=30){
   const fps=1000*count/(now-sample)
   canvas.dataset.fps=fps.toFixed(1)
   if(fps<22&&quality>.56){quality*=.8;size()}
   count=0;sample=now
  }
 }
 const observer=new ResizeObserver(size)
 async function setup(){
  const photo=await new T.TextureLoader().loadAsync('/lagoon.png')
  if(stopped){photo.dispose();return}
  textures.add(photo)
  photo.colorSpace=T.SRGBColorSpace
  updates=[river(scene,photo,textures),cascade(scene)]
  observer.observe(canvas)
  size()
  frame=requestAnimationFrame(render)
 }
 function lost(){cancelAnimationFrame(frame);failed()}
 canvas.addEventListener('webglcontextlost',lost)
 setup().catch(err=>{if(!stopped){console.error(err);lost()}})
 return ()=>{
  stopped=true
  observer.disconnect();cancelAnimationFrame(frame)
  canvas.removeEventListener('webglcontextlost',lost)
  const materials=new Set<T.Material>(),geos=new Set<T.BufferGeometry>()
  scene.traverse(o=>{
   if(o instanceof T.InstancedMesh)o.dispose()
   if(o instanceof T.Mesh||o instanceof T.Points){geos.add(o.geometry);materials.add(o.material)}
  })
  materials.forEach(m=>m.dispose());geos.forEach(g=>g.dispose());textures.forEach(t=>t.dispose())
  renderer.dispose();renderer.forceContextLoss()
 }
}
