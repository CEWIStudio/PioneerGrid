<script setup lang="ts">
import {computed} from 'vue'
const props=defineProps<{focus:{x:number,y:number},scale:number,w:number,h:number,layer:string}>()
const emit=defineEmits<{unavailable:[]}>()
const missing=new Set<string>()
function failed(url:string,event:Event){
 (event.target as HTMLImageElement).hidden=true
 missing.add(url)
 const base=view.value.list.filter(t=>t.z===view.value.min)
 if(base.length&&base.every(t=>missing.has(t.url)))emit('unavailable')
}
// Each local pyramid has its own origin in game centimetres and tile grid.
const grids={
 realisticLayer:{x:-467871,y:-526962,span:1048576,min:2,max:7,columns:4,pixels:512},
 gameLayer:{x:-418448.915,y:-468750,span:937500,min:3,max:6,columns:5,pixels:256}
}
const view=computed(()=>{
 const {scale,w,h,focus,layer}=props
 const atlas=layer==='realisticLayer'
 const grid=atlas?grids.realisticLayer:grids.gameLayer
 const x0=w/2+(grid.x-focus.x)*scale,y0=h/2+(grid.y-focus.y)*scale
 const zoom=grid.min+Math.round(Math.log2(scale*grid.span/(grid.pixels*grid.columns)))
 const detail=Math.min(grid.max,Math.max(grid.min,zoom))
 const list=[]
 for(const z of new Set([grid.min,detail])){
  const count=grid.columns*2**(z-grid.min),side=grid.span*scale/count
  // The Atlas archive excludes the outer eighth of the square on each side.
  const pad=atlas?Math.floor(count/8):0
  for(let i=Math.max(pad,Math.floor(-x0/side));i<Math.min(count-pad,Math.ceil((w-x0)/side));i++)
  for(let j=Math.max(pad,Math.floor(-y0/side));j<Math.min(count-pad,Math.ceil((h-y0)/side));j++){
   const url='/maps/'+layer+'/'+z+'/'+i+'/'+j+(atlas&&z===7?'.avif':'.webp')
   list.push({url,z,left:x0+i*side,top:y0+j*side,size:side+.5})
  }
 }
 // Omit the blank padding outside each source's map rectangle.
 const margin=atlas?137216:93750
 const left=x0+margin*scale,top=y0+margin*scale
 const width=(grid.span-2*margin)*scale
 const clipPath='inset('+[top,w-left-width,h-top-width,left].map(v=>v+'px').join(' ')+')'
 return {list,clipPath,min:grid.min}
})
</script>
<template>
<div class="terrain" :class="layer" :style="{clipPath:view.clipPath}">
<img v-for="t in view.list" :key="t.url" :src="t.url" referrerpolicy="no-referrer" alt="" :style="{left:t.left+'px',top:t.top+'px',width:t.size+'px',height:t.size+'px'}" @load="missing.delete(t.url)" @error="failed(t.url,$event)">
</div>
</template>
<style scoped>
.terrain{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.terrain img{position:absolute;filter:none;object-fit:fill}
.realisticLayer{filter:saturate(1.16) brightness(.83) contrast(1.1)}
.gameLayer{filter:contrast(1.13) brightness(.85) saturate(1.22)}
</style>
