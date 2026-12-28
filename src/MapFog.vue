<script setup lang="ts">
import {ref,watchPostEffect} from 'vue'
import {radius} from './exploration'
const props=defineProps<{points:{x:number,y:number}[],w:number,h:number,scale:number,sx:(x:number)=>number,sy:(y:number)=>number}>()
const canvas=ref<HTMLCanvasElement>()
watchPostEffect(()=>{
 const el=canvas.value
 if(!el)return
 const dpr=Math.min(2,window.devicePixelRatio||1)
 const {w,h,scale,sx,sy,points}=props
 const width=Math.ceil(w*dpr),height=Math.ceil(h*dpr)
 if(el.width!==width||el.height!==height){el.width=width;el.height=height}
 const ctx=el.getContext('2d')!
 ctx.setTransform(dpr,0,0,dpr,0,0)
 ctx.globalCompositeOperation='source-over'
 ctx.fillStyle='#0c1521'
 ctx.fillRect(0,0,w,h)
 ctx.fillStyle='#223345'
 for(let i=12;i<w;i+=28)for(let j=12;j<h;j+=28)ctx.fillRect(i,j,1.3,1.3)
 ctx.globalCompositeOperation='destination-out'
 const r=radius*scale
 ctx.beginPath()
 for(const point of points){
  const x=sx(point.x),y=sy(point.y)
  if(x+r<0||x-r>w||y+r<0||y-r>h)continue
  ctx.moveTo(x+r,y)
  ctx.arc(x,y,r,0,2*Math.PI)
 }
 ctx.fill()
})
</script>
<template><canvas ref="canvas" class="fog" aria-hidden="true"/></template>
<style scoped>.fog{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}</style>
