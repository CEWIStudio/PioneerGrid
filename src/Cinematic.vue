<script setup lang="ts">
import {onMounted,onUnmounted,ref} from 'vue'
import Lagoon from './Lagoon.vue'
import type {Backdrop} from './scenes'
const props=defineProps<{backdrop:Backdrop}>()
const layer=ref<HTMLCanvasElement>()
const scene=ref<HTMLDivElement>()
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let frame=0,timer=0
function sunlight(){
 const date=new Date()
 const hour=date.getHours()+date.getMinutes()/60
 const angle=(hour-6)*Math.PI/12
 const daylight=Math.min(1,Math.max(0,Math.sin(angle)*2+.13))
 const warm=Math.max(0,1-Math.abs(Math.sin(angle)-.18)*3.2)
 const el=scene.value!
 el.style.setProperty('--brightness',String(.4+.6*daylight))
 el.style.setProperty('--blue',String((1-daylight)*.44))
 el.style.setProperty('--gold',String(.25*warm))
 el.style.setProperty('--lamp',String(1-daylight*.74))
 el.style.setProperty('--shade',String(.09+daylight*.23))
 el.style.setProperty('--direction',Math.round(Math.cos(angle)*58)+'deg')
 el.style.setProperty('--length',String(1+.85*Math.abs(Math.cos(angle))))
}
function draw(time:number){
 const ctx=layer.value!.getContext('2d')
 if(!ctx)return
 ctx.clearRect(0,0,1672,941)
 ctx.globalCompositeOperation='lighter'
 if(props.backdrop.id==='smelter')for(let i=1;i<=38;i++){
  const age=(time/(1600+41*i)+i*.618)%1
  const x=286+Math.sin(i*42)*54+age*90+Math.sin(time*.002+i)*age*18
  const y=600-age*(80+i*5)
  ctx.fillStyle='rgba(255,123,30,'+.8*Math.sin(age*Math.PI)**2+')'
  ctx.fillRect(x,y,1.6,2.4)
 }
 for(let i=1;i<=56;i++){
  const x=(i*369+time*.008)%1672,y=340+(i*397)%490+Math.cos(i+time*.0006)*21
  ctx.fillStyle='rgba(255,215,146,'+(.22+.21*Math.sin(time*.002+i))+')'
  ctx.beginPath();ctx.arc(x,y,.5+i%4*.35,0,7);ctx.fill()
 }
 if(!reduced.matches)frame=requestAnimationFrame(draw)
}
function restart(){
 cancelAnimationFrame(frame)
 frame=requestAnimationFrame(draw)
}
onMounted(()=>{
 sunlight()
 timer=window.setInterval(sunlight,60000)
 reduced.addEventListener('change',restart)
 restart()
})
onUnmounted(()=>{cancelAnimationFrame(frame);clearInterval(timer);reduced.removeEventListener('change',restart)})
</script>
<template>
 <div ref="scene" class="cinematic" aria-hidden="true">
  <div class="plate" :style="{backgroundImage:'url(/'+backdrop.id+'.png)'}">
   <Lagoon v-if="backdrop.id==='lagoon'"/>
   <div class="shade"></div>
  </div>
  <div class="tint"></div>
  <canvas ref="layer" width="1672" height="941"></canvas>
  <i v-for="(light,i) in backdrop.lights" :key="i" :style="{left:light[0]/16.72+'%',top:light[1]/9.41+'%'}"></i>
 </div>
</template>
<style scoped>
.cinematic{position:absolute;width:max(100vw,177.684dvh);aspect-ratio:1672/941;top:50%;left:50%;transform:translate(-50%,-50%);z-index:-2;overflow:hidden;pointer-events:none}
.cinematic>div,.cinematic>canvas{position:absolute;inset:0;width:100%;height:100%}
.plate{background-size:100% 100%;filter:brightness(var(--brightness));transition:filter 15s}
.tint{background:linear-gradient(145deg,rgba(251,132,34,var(--gold)),transparent 75%),rgba(5,31,76,var(--blue));mix-blend-mode:color}
.shade{position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 7%,#06172288 11% 14%,transparent 16% 21%,#071828 27%,transparent 39%);transform-origin:50% 35%;transform:skewX(var(--direction)) scaleY(var(--length));mask-image:linear-gradient(transparent 27%,black 68%,transparent);opacity:var(--shade);animation:drift 32s ease-in-out alternate infinite}
.cinematic i{position:absolute;width:4%;aspect-ratio:1;transform:translate(-50%,-50%);background:radial-gradient(#fff9dc 1%,#ffb529af 8%,#ff80002e 33%,transparent 70%);opacity:var(--lamp);mix-blend-mode:screen}
@keyframes drift{to{translate:8% 0}}
@media(prefers-reduced-motion:reduce){.shade{animation:none}}
</style>
