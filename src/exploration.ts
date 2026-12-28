import {watch,computed,ref,shallowRef,onMounted,onUnmounted} from 'vue'
import {api,type World} from './account'

type Point={x:number,y:number}
export const radius=15000
export function useExploration(world:World,enabled=()=>true){
 const full=ref(false),failed=ref(false)
 const points=shallowRef<Point[]>([])
 let scope='',cursor=0,timer=0,stopped=false,pending=false
 async function refresh(){
  if(stopped||pending||!enabled())return
  clearTimeout(timer)
  pending=true
  let more=false
  try{
   if(document.hidden)return
   const response=await api('exploration?scope='+scope+'&since='+cursor,undefined,'GET',world)
   if(stopped)return
   if(response.scope!==scope)points.value=[]
   scope=response.scope
   cursor=response.cursor
   more=response.more
   if(response.points.length)points.value=points.value.concat(response.points.map(([x,y]:number[])=>({x,y})))
   failed.value=false
  }catch{failed.value=true}
  finally{
   pending=false
   if(!stopped)timer=window.setTimeout(refresh,more?250:3000)
  }
 }
 watch(enabled,on=>{if(on)void refresh();else clearTimeout(timer)})
 onMounted(refresh)
 onUnmounted(()=>{stopped=true;clearTimeout(timer)})
 const index=computed(()=>{
  const cells=new Map<string,Point[]>()
  for(const p of points.value){
   const key=Math.floor(p.x/radius)+','+Math.floor(p.y/radius)
   if(!cells.has(key))cells.set(key,[])
   cells.get(key)!.push(p)
  }
  return cells
 })
 function discovered(p:Point){
  if(full.value)return true
  const x=Math.floor(p.x/radius),y=Math.floor(p.y/radius)
  for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
   if(index.value.get(i+','+j)?.some(a=>(a.x-p.x)**2+(a.y-p.y)**2<=radius**2))return true
  }
  return false
 }
 return {full,failed,points,discovered,refresh}
}
