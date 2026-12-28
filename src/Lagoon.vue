<script setup lang="ts">
import {ref,onMounted,onUnmounted} from 'vue'
const canvas=ref<HTMLCanvasElement>()
const live=ref(false)
let stop:(()=>void)|undefined
onMounted(async()=>{
 try{
  const {start}=await import('./lagoonScene')
  if(canvas.value)stop=start(canvas.value,()=>live.value=true,()=>live.value=false)
 }catch(e){console.warn('3D-weergave niet beschikbaar',e)}
})
onUnmounted(()=>stop?.())
</script>
<template>
 <div class="lagoon" aria-hidden="true"><canvas ref="canvas" :class="{live}"></canvas></div>
</template>
<style scoped>
.lagoon{position:absolute;inset:0;pointer-events:none}
canvas{display:block;width:100%;height:100%;opacity:0;transition:opacity .35s}
canvas.live{opacity:1}
</style>
