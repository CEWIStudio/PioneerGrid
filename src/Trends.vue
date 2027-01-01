<script setup lang="ts">
import {tr,language} from "./i18n"
import {ref,computed,watch} from 'vue'
import {demoHistory} from './demo'
import {api} from './account'
import {fmt,transport} from './model'
type Point={time:number,made:number,used:number,capacity:number}
const props=defineProps<{demo:boolean,world:string,session?:string,updated:number}>()
const session=ref(props.session??''),metric=ref(''),minutes=ref(60)
const result=ref<{sessions:{session:string}[],metrics:string[],points:Point[],interval:number}>()
const error=ref(''),hover=ref<Point>()
let request=0
watch([session,metric,minutes,()=>props.updated],async(values,old)=>{
 const id=++request
 if(!old||values.slice(0,3).some((v,i)=>v!==old[i]))result.value=undefined
 try{
  const response=props.demo?demoHistory(props.updated,minutes.value,metric.value):await api('trends',{world:props.world,session:session.value,metric:metric.value,minutes:minutes.value})
  if(id!==request)return
  result.value=response
  error.value=''
  if(!session.value&&response.sessions.length)session.value=response.sessions[0].session
  hover.value=undefined
 }catch{if(id===request)error.value='Meetgegevens konden niet worden geladen.'}
},{immediate:true})
const series=computed(()=>result.value?.points??[])
const top=computed(()=>Math.max(1,...series.value.flatMap(p=>[p.made,p.used,p.capacity])))
const stamp=(time:number)=>new Date(time).toLocaleString(language.value,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})
const point=computed(()=>hover.value??series.value.at(-1))
const keys=['made','used','capacity'] as const
const labels=computed(()=>metric.value?['Productie','Verbruik','Maximum']:['Opwekking','Verbruik','Capaciteit'])
const colors=['#66dec5','#ffaf52','#81aafa']
const segments=computed(()=>{
 const rows:Point[][]=[]
 for(const p of series.value){
  const prev=rows.at(-1)?.at(-1)
  if(!prev||p.time-prev.time>result.value!.interval*2.2)rows.push([])
  rows.at(-1)!.push(p)
 }
 return rows
})
const x=(p:Point)=>1000*(p.time-series.value[0].time)/Math.max(1,series.value.at(-1)!.time-series.value[0].time)
const y=(v:number)=>215-200*v/top.value
function inspect(e:PointerEvent){
 const box=(e.currentTarget as SVGElement).getBoundingClientRect()
 const pos=(e.clientX-box.left)*1000/box.width
 hover.value=series.value.reduce((best,p)=>Math.abs(x(p)-pos)<Math.abs(x(best)-pos)?p:best)
}
</script>
<template>
 <div class="history">
  <h2>{{tr('Trendgrafiek')}} <small>{{demo?tr('Voorbeeldgegevens'):tr('30 dagen bewaard')}} · {{metric?tr(transport(metric).unit):'MW'}}</small></h2>
  <div class="filters">
   <select :aria-label="tr('Spelsessie')" v-model="session" @change="metric=''">
    <option v-if="session&&!result?.sessions.some(s=>s.session===session)" :value="session">{{session}}</option>
    <option v-for="s in result?.sessions" :key="s.session">{{s.session}}</option>
   </select>
   <select :aria-label="tr('Meetwaarde')" v-model="metric"><option value="">{{tr('Stroom')}}</option><option v-for="n in result?.metrics" :key="n">{{n}}</option></select>
   <select :aria-label="tr('Tijdvak')" v-model="minutes"><option :value="10">{{tr('10 minuten')}}</option><option :value="60">{{tr('1 uur')}}</option><option :value="1440">{{tr('24 uur')}}</option><option :value="10080">{{tr('7 dagen')}}</option><option :value="43200">{{tr('30 dagen')}}</option></select>
  </div>
  <p v-if="error">{{tr(error)}}</p>
  <template v-else-if="point">
   <div class="values"><b>{{stamp(point.time)}}</b><span v-for="(k,i) in keys" :key="k" :style="{color:colors[i]}">{{tr(labels[i])}} · {{fmt(point[k])}}</span></div>
   <svg v-if="series.length>1" viewBox="0 0 1000 230" preserveAspectRatio="none" @pointermove="inspect" @pointerleave="hover=undefined">
    <path d="M0 15H1000 M0 65H1000 M0 115H1000 M0 165H1000 M0 215H1000" stroke="#304050"/>
    <line :x1="x(point)" :x2="x(point)" y1="0" y2="225" stroke="#8495a9"/>
    <g v-for="(key,i) in keys" :key="key" :stroke="colors[i]">
     <template v-for="segment in segments" :key="segment[0].time">
      <polyline v-if="segment.length>1" :points="segment.map(p=>x(p)+','+y(p[key])).join(' ')" fill="none" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
      <circle v-else :cx="x(segment[0])" :cy="y(segment[0][key])" r="3" :fill="colors[i]"/>
     </template>
    </g>
   </svg>
   <p v-else>{{tr('Eerste meetpunt opgeslagen. De lijn verschijnt bij het volgende meetpunt.')}}</p>
   <small>{{stamp(series[0].time)}} – {{stamp(series.at(-1)!.time)}} · {{series.length}} {{tr('meetpunten ·')}} {{demo?tr('Voorbeeld per'):tr('Gemiddelden per')}} {{result!.interval/1000}} s</small>
  </template>
  <p v-else>{{result?tr('Geen meetpunten in dit tijdvak. Kies een ander tijdvak of start de registratie.'):tr('Meetgegevens laden…')}}</p>
 </div>
</template>
<style scoped>
.history{padding:24px;border:1px solid var(--line);border-radius:16px;background:#151f2c}
.filters,.values{display:flex;gap:16px;flex-wrap:wrap;margin:15px 0}
.filters select{width:auto;max-width:100%;margin:0}
svg{display:block;width:100%;height:265px;cursor:crosshair}
</style>
