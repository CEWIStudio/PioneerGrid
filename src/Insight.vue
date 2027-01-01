<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {Sparkles,ArrowRight,MapPinned,TriangleAlert} from '@lucide/vue'
import {tr} from './i18n'
import {fmt,transport,recipes} from './model'
import JourneyPanel from './JourneyPanel.vue'
import {api} from './account'
import {demoHistory} from './demo'
import Bottlenecks from './Bottlenecks.vue'
import type {MachineTarget} from './machines'
import type {Advice} from './useAdvice'
import type {Extra} from './advice'
const props=defineProps<{a:Advice,kind:Extra,title:string,world:string,saved:number}>()
defineEmits<{goal:[id:string],map:[],locate:[target:MachineTarget]}>()
const machines=[...new Map(recipes.filter(r=>r.mw>0&&!r.alt&&!r.machine.includes('Particle')).map(r=>[r.machine,r.mw]))]
const machine=ref('Constructor')
const mw=computed(()=>machines.find(([name])=>name===machine.value)?.[1]??4)
const limits=ref<Record<string,number>>({})
const minutes=ref(60),product=ref(''),history=ref<{time:number,made:number}[]>([])
const options=computed(()=>props.a.efficiency.map(p=>p.name))
const metric=computed(()=>options.value.includes(product.value)?product.value:options.value[0])
const error=ref(false)
watch([metric,minutes,()=>props.a.d?.session,()=>props.saved,()=>props.a.demo],async(_,__,cleanup)=>{
 if(props.kind!=='growth')return
 let canceled=false
 cleanup(()=>{canceled=true})
 const d=props.a.d
 history.value=[]
 error.value=false
 if(!d||!metric.value)return
 try{
  const result=props.a.demo?demoHistory(d.at,minutes.value,metric.value):await api('trends',{world:props.world,session:d.session,metric:metric.value,minutes:minutes.value})
  if(!canceled)history.value=result.points
 }catch{if(!canceled)error.value=true}
},{immediate:true})
const change=computed(()=>{
 const h=history.value
 if(h.length<2)return
 const first=h[0],last=h[h.length-1],delta=last.made-first.made
 return {delta,pct:first.made?100*delta/first.made:null,span:(last.time-first.time)/60000,first:first.made,last:last.made}
})
const curve=computed(()=>{
 const h=history.value,high=Math.max(1,...h.map(p=>p.made))
 return h.map(p=>((p.time-h[0].time)*300/(h[h.length-1].time-h[0].time||1))+','+(58-54*p.made/high)).join(' ')
})
const goal=computed(()=>props.a.best)
const combined=computed(()=>{
 const sums=new Map<string,number>()
 for(const bag of props.a.bags??[])for(const [k,n] of Object.entries(bag.items))if(n)sums.set(k,(sums.get(k)??0)+n)
 return [...sums].sort((a,b)=>b[1]-a[1])
})
const goalTime=(s:number)=>!s?tr('Voldoende'):Number.isFinite(s)?'≈ '+Math.ceil(s/60)+' min':tr('Geen betrouwbare eindtijd')
</script>
<template>
 <section class="insight" :class="{hero:kind==='assistant'}">
  <h2><Sparkles v-if="kind==='assistant'"/><TriangleAlert v-if="kind==='warnings'"/>{{tr(title)}}<small v-if="a.offline">{{tr('Offline')}}</small></h2>
  <div class="content">
  <small v-if="!a.d">{{tr('Nog geen meting')}}</small>
  <template v-else-if="kind==='assistant'||kind==='next'">
   <div v-if="kind==='assistant'&&a.alerts.length" class="line warn"><strong>{{tr(a.alerts[0].title)}}</strong>{{a.alerts[0].detail}}</div>
   <button v-if="goal" class="target" @click="$emit('goal',goal.step.id)"><strong>{{goal.step.name}}</strong><ArrowRight/></button>
   <Bottlenecks v-if="kind==='assistant'" :a="a" :key="a.d.session" @locate="$emit('locate',$event)"/>
   <template v-if="goal">
    <small>{{tr('Tier')}} {{goal.step.tier}} · {{goalTime(goal.seconds)}} · {{tr('Opslag + team')}}</small>
    <div v-for="r in goal.rows" :key="r.name" class="line">
     {{r.name}}<b :class="{warn:r.need}">{{r.need===null?'—':r.need?fmt(r.need)+' '+tr('nodig'):'✓'}}</b>
    </div>
    <template v-if="kind==='assistant'&&a.nearby.length&&a.target===goal">
     <small>{{tr('Basisrecepten · geschatte grondstoffen')}}</small>
     <div class="chips"><span v-for="r in a.nearby" :key="r.name">{{fmt(r.n)}} × {{r.name}}</span></div>
    </template>
    <template v-if="kind==='next'">
     <small>{{tr('Snelste eerst, anders kleinste tekort')}}</small>
     <button v-for="g in a.goals.slice(1,5)" :key="g.step.id" class="target" @click="$emit('goal',g.step.id)">{{g.step.name}} <small>{{Number.isFinite(g.seconds)?goalTime(g.seconds):Number.isFinite(g.gap)?fmt(g.gap)+' '+tr('nodig'):'—'}}</small></button>
    </template>
   </template>
   <small v-else>{{tr('Geen beschikbare mijlpaalgegevens')}}</small>
   <div v-if="kind==='assistant'&&a.nets.length" class="line">{{tr('Kleinste reserve')}} · #{{a.nets[0].id}}<b :class="{warn:a.nets[0].free<0}">{{fmt(a.nets[0].free)}} MW</b></div>
  </template>
  <template v-else-if="kind==='reserve'">
   <select v-model="machine" :aria-label="tr('Machines')"><option v-for="[m,p] in machines" :key="m" :value="m">{{m}} · {{fmt(p)}} MW</option></select>
   <small>{{tr('Capaciteit min piekvraag · 100% klok')}}</small>
   <div v-for="g in a.nets" :key="g.id" class="line">#{{g.id}} · {{fmt(g.free)}} MW<b :class="{warn:g.trip||g.free<0}">{{g.trip?tr('Zekering uitgevallen'):'+'+Math.max(0,Math.floor(g.free/mw))+' ×'}}</b></div>
   <small v-if="!a.nets.length">{{tr('Geen stroomgegevens')}}</small>
  </template>
  <template v-else-if="kind==='forecast'">
   <small v-if="a.minutes<.49">{{tr('Minimaal 30 seconden opslagmetingen nodig')}}</small>
   <small v-else>{{tr('Opslagverandering')}} · {{fmt(a.minutes)}} min · {{tr('Vul de capaciteit in voor de vultijd')}}</small>
   <div v-for="s in a.stocks" :key="s.name">
    <div class="line">{{s.name}} · {{fmt(s.stock)}}<b>{{fmt(s.delta)}}/min</b></div>
    <div class="line" v-if="s.delta>0"><input type="number" min="1" :aria-label="tr('Capaciteit')+' '+s.name" :placeholder="tr('Capaciteit')" v-model.number="limits[s.name]"><span v-if="limits[s.name]>0">{{tr('Vol over')}} ≈ {{Math.max(0,Math.ceil((limits[s.name]-s.stock)/s.delta))}} min</span></div>
    <small class="warn" v-if="s.delta<0">{{tr('Leeg over')}} ≈ {{Math.ceil(s.empty)}} min</small>
   </div>
   <small v-if="a.minutes>=.49&&!a.stocks.length">{{tr('Geen voorraad')}}</small>
  </template>
  <template v-else-if="kind==='efficiency'">
   <small>{{tr('Productie / maximum per product')}}</small>
   <div v-for="p in a.efficiency" :key="p.name">
    <div class="line">{{p.name}}<b :class="{warn:p.pct<80}">{{fmt(p.pct)}}%</b></div>
    <progress :value="p.pct" max="100"/><small>{{fmt(p.made)}} / {{fmt(p.max)}} {{tr(transport(p.name).unit)}}</small>
   </div>
   <small v-if="!a.efficiency.length">{{tr('Geen productiegegevens')}}</small>
  </template>
  <template v-else-if="kind==='diagnose'">
   <div v-for="i in a.issues" class="line"><strong>{{i.count}} × {{i.type}}</strong><span>{{tr(i.reason)}} {{i.detail}}</span></div>
   <small v-if="!a.issues.length">{{tr('Geen gemelde problemen')}}</small>
  </template>
  <template v-else-if="kind==='warnings'">
   <div v-for="item in a.alerts" class="line"><strong class="warn">{{tr(item.title)}}</strong>{{item.detail}}</div>
   <small v-if="!a.alerts.length">{{tr('Geen gemelde problemen')}}</small>
  </template>
  <template v-else-if="kind==='team'">
   <div v-for="b in a.bags" :key="b.id" class="line"><strong>{{b.name}}</strong><span v-if="b.location">X {{fmt(b.location.x/100)}} · Y {{fmt(b.location.y/100)}} m</span></div>
   <small v-if="a.bags?.length">{{tr('HUB-materialen in inventarissen')}}</small>
   <small v-else>{{tr('Geen spelersgegevens')}}</small>
   <div class="chips"><span v-for="[name,n] in combined" :key="name">{{name}} · {{fmt(n)}}</span></div>
   <button v-if="!a.demo" @click="$emit('map')"><MapPinned/>{{tr('Wereldkaart')}}</button>
  </template>
  <template v-else-if="kind==='logistics'">
   <div v-for="v in a.vehicles" :key="v.vehicle">
    <div class="line"><strong>{{v.name}}</strong><span v-if="v.next">→ {{v.next}}</span></div>
    <small>{{tr('Retour')}} {{v.seconds?fmt(v.seconds)+' s':'—'}} · {{tr('Stilstand')}} {{v.stationary==null||a.offline?'—':fmt(v.stationary)+' s'}}</small>
    <div v-for="f in v.flows" class="line">{{f.name}}<b>{{fmt(f.rate)}} {{tr(transport(f.name).unit)}}</b></div>
    <small v-if="v.validTrips&&!v.flows?.length" class="warn">{{tr('Geen lossing gemeten')}}</small>
    <small v-if="!v.validTrips">{{tr('Wacht op volledige rit')}}</small>
   </div>
   <small v-if="!a.vehicles.length">{{tr('Geen gemeten routes')}}</small>
   <details v-if="!a.demo" class="journey-panel">
    <summary>{{tr('Ritregistratie · Treinen en vrachtwagens')}}</summary>
    <JourneyPanel/>
   </details>
  </template>
  <template v-else-if="kind==='resources'">
   <small v-if="a.nearby.length">{{a.target?.step.name}} · {{tr('Hemelsbreed vanaf')}} {{a.bags?.find(b=>b.location)?.name??'—'}}</small>
   <div v-for="r in a.nearby" :key="r.name">
    <div class="line">{{fmt(r.n)}} × {{r.name}}<b>{{r.point?fmt(Math.round(r.point.meters))+' m':tr('Geen bekende locatie')}}</b></div>
    <small v-if="r.point">X {{fmt(r.point.x/100)}} · Y {{fmt(r.point.y/100)}} m</small>
   </div>
   <small v-if="!a.nearby.length">{{tr('Geen berekende grondstofvraag')}}</small>
   <button v-if="!a.demo" @click="$emit('map')"><MapPinned/>{{tr('Wereldkaart')}}</button>
  </template>
  <template v-else-if="kind==='growth'">
   <select v-if="metric" :value="metric" :aria-label="tr('Product')" @change="product=($event.target as HTMLSelectElement).value"><option v-for="name in options" :key="name">{{name}}</option></select>
   <select v-model="minutes" :aria-label="tr('Tijdvak')"><option :value="60">1 h</option><option :value="1440">24 h</option><option :value="10080">7 d</option></select>
   <template v-if="change&&metric">
    <div class="line">{{fmt(change.first)}} → {{fmt(change.last)}} {{tr(transport(metric).unit)}}<b :class="{warn:change.delta<0}">{{change.pct===null?'—':(change.delta>0?'+':'')+fmt(change.pct)+'%'}}</b></div>
    <svg viewBox="0 0 300 60" width="100%" aria-hidden="true"><polyline :points="curve" stroke="var(--mint)" stroke-width="2" fill="none"/></svg>
    <small>{{tr('Eerste tot laatste meting')}} · {{fmt(change.span)}} min</small>
   </template>
   <small v-else>{{tr(error?'Meetgegevens konden niet worden geladen.':'Activeer trendopslag voor productiegeschiedenis')}}</small>
  </template>
  </div>
 </section>
</template>
<style scoped>
summary{cursor:pointer;color:var(--mint);padding:8px 0}
.insight{padding:18px 20px;border:1px solid #2e3b4e;border-radius:14px;background:#161f2c;flex:1;min-width:0}
.hero{background:linear-gradient(125deg,#203337,#16202d 70%);border-color:#37645e}
h2,.line,.target,.chips{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
h2{font-size:16px;margin:0 0 14px}h2 svg{color:var(--amber);width:19px}
.content{display:flex;flex-direction:column;gap:10px;overflow:auto;max-height:350px;padding-right:4px;overflow-wrap:anywhere}
.hero .content{max-height:640px}
.content > *{flex-shrink:0}
.line,.target{justify-content:space-between;font-size:14px}.line{padding:6px 0;border-bottom:1px solid #293546}
.target{width:100%;text-align:left;background:#101925;white-space:normal}.target strong{font-size:18px}
small{color:#a7b9d1;line-height:1.55}b{color:var(--mint)}.warn{color:#ffb070}
progress{width:100%;height:6px;accent-color:var(--mint)}
.chips span{background:#0e1925;color:#bfe4e1;padding:5px 8px;border-radius:6px;font-size:13px}
select,input{width:100%;margin:0;min-width:0}input{max-width:145px}button{align-self:start}
</style>
