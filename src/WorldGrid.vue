<script setup lang="ts">
import {transportLabel,tr} from "./i18n"
import Brand from "./Brand.vue"
import RouteTransport from './RouteTransport.vue'
import {computed,ref,watchEffect,nextTick} from 'vue'
import {BaseEdge,getBezierPath,VueFlow,Controls,Background,Handle,Position,setupVueFlow,type Connection,type Edge,type Node} from '@xyflow/vue'
import {Factory,ArrowLeft,Plus,Trash2,ArrowRight} from '@lucide/vue'
import {fmt,icon,transport} from './model'
import {network,cyclic} from './network'
import type {World} from './account'
const props=defineProps<{world:World,status:string,initialRoute?:string}>()
defineEmits<{map:[id:string,route:string],open:[id:string],create:[raw:string]}>()
const world=props.world
const routes=computed(()=>world.routes??[])
const result=computed(()=>network(world.items,routes.value,world.progress))
const ordered=computed(()=>[...result.value.sites.keys()].flatMap(id=>routes.value.filter(r=>r.target===id)))
const site=(id:string)=>result.value.sites.get(id)
const name=(id:string)=>world.items.find(f=>f.id===id)?.name||tr('Naamloos')
const rate=(id:string)=>result.value.rates.get(id)??0
const selected=ref(props.initialRoute??'')
const trip=(id:string)=>result.value.transportPlans.get(id)
function inspect(id:string){
 selected.value=id
 nextTick(()=>document.querySelector('.route.chosen')?.scrollIntoView({block:'nearest'}))
}
const nodes=ref<Node[]>(world.items.map((f,i)=>({id:f.id,type:'site',data:{},position:f.grid??{x:i%3*510,y:Math.floor(i/3)*460}})))
const edges=ref<Edge[]>([])
setupVueFlow()
function savePositions(){
 if(world.role==='viewer')return
 for(const n of nodes.value)world.items.find(f=>f.id===n.id)!.grid={...n.position}
}
function valid(c:Connection|Edge){
 if('id' in c&&routes.value.some(r=>r.id===c.id))return true
 const item=c.sourceHandle?.slice(4)
 return !!item&&c.targetHandle==='in-'+item&&!cyclic(routes.value,c.source,c.target)&&
 !routes.value.some(r=>r.source===c.source&&r.target===c.target&&r.item===item)
}
function connect(c:Connection){
 if(world.role==='viewer'||!valid(c))return
 const id=crypto.randomUUID()
 world.routes=[...routes.value,{id,source:c.source,target:c.target,item:c.sourceHandle!.slice(4)}]
 inspect(id)
}
function ports(id:string,out:boolean){
 const s=site(id)
 const list=[...(out?s?.outputs:s?.inputs)??[]]
 for(const r of routes.value)if((out?r.source:r.target)===id&&!list.some(p=>p.item===r.item))list.push({item:r.item,total:0,left:0})
 return list
}
watchEffect(()=>{
 edges.value=routes.value.map(r=>{
  const amount=rate(r.id)
  const t=trip(r.id)
  const color=t?.limited?'#ff6767':t?.capacity===null||t?.locked?'#ffbf6a':amount?'#66dec5':'#9baec5'
  return {id:r.id,source:r.source,target:r.target,sourceHandle:'out-'+r.item,targetHandle:'in-'+r.item,
   type:'freight',data:{color,name:transportLabel(t?.name),rate:fmt(amount)+' / '+(t?.capacity==null?'?':fmt(t.capacity))+' '+tr(transport(r.item).unit)},
   animated:amount>0,style:{stroke:color,strokeWidth:selected.value===r.id?3.5:2.5}}
 })
})
</script>
<template>
<header><Brand/><slot name="mode"/>
 <strong class="title">{{world.name}} {{tr('· Fabrieksoverzicht')}}</strong><small class="status">{{tr(status)}}</small><slot name="profile"/></header>
<div class="layout">
<aside>
 <button @click="$emit('open',world.active)"><ArrowLeft/>{{tr('Terug naar de fabriek')}}</button>
 <button v-if="world.role!=='viewer'" class="accent" @click="$emit('create',JSON.stringify({version:1,name:tr('Fabriek ')+(world.items.length+1),nodes:[],edges:[]}))"><Plus/>{{tr('Nieuwe fabriek')}}</button>
 <h2>{{tr('Transport')}} <small>{{routes.length}}</small></h2>
 <small>{{tr('Sleep van een')}} <b>{{tr('uitgang rechts')}}</b> {{tr('naar de')}} <span>{{tr('ingang links')}}</span> {{tr('van hetzelfde product. Laat die ingang in de fabriek vrij. Terugkoppelingen zijn niet mogelijk.')}}</small>
 <small v-if="routes.length">{{tr('Bij gedeeld aanbod krijgen de bovenste routes voorrang. Op de lijn staat doorvoer / capaciteit. Klik erop om het vervoer te kiezen.')}}</small>
 <div v-for="r in ordered" :key="r.id" class="route" :class="{chosen:selected===r.id,blocked:trip(r.id)?.limited}">
 <button @click="selected=selected===r.id?'':r.id"><strong>{{r.item}}</strong><small>{{name(r.source)}} → {{name(r.target)}}</small><small>{{transportLabel(trip(r.id)?.name)}}<template v-if="trip(r.id)?.vehicle&&trip(r.id)?.timing.minutes"> · {{tr(trip(r.id)?.timing.source)}} {{fmt(trip(r.id)!.timing.minutes!)}} min</template></small><b :class="{empty:trip(r.id)?.limited}">{{fmt(rate(r.id))}} {{tr(transport(r.item).unit)}} {{trip(r.id)?.limited?tr('· Knelpunt'):trip(r.id)?.capacity===null?tr('· Tijd nodig'):''}}</b></button>
 <div v-if="selected===r.id&&world.role!=='viewer'" class="edit">
 <RouteTransport v-if="trip(r.id)" :route="r" :world="world" :trip="trip(r.id)!" @map="$emit('map',$event,r.id)"/>
 <label>{{tr('Limiet in')}} {{tr(transport(r.item).unit)}}<input type="number" min="0" step="any" :placeholder="tr('Automatisch')" :value="r.limit" @change="e=>{const el=e.target as HTMLInputElement;if(el.validity.valid)r.limit=el.value?el.valueAsNumber:undefined;else el.value=String(r.limit??'')}"></label>
 <button @click="world.routes=routes.filter(x=>x.id!==r.id)"><Trash2/>{{tr('Route verwijderen')}}</button></div>
 </div>
</aside>
<main>
<VueFlow :nodes-draggable="world.role!=='viewer'" :nodes-connectable="world.role!=='viewer'" v-model:nodes="nodes" v-model:edges="edges" fit-view :max-zoom="1.25" :min-zoom=".06" color-mode="dark" :delete-key-code="null" :is-valid-connection="valid" @connect="connect" @node-drag-stop="savePositions" @edge-click="inspect($event.edge.id)">
<Background color="#33404f" :gap="22"/><Controls/>
<template #edge-freight="e">
 <BaseEdge :id="e.id" :style="{stroke:String(e.data?.color),strokeWidth:selected===e.id?3.5:2.5}" :path="getBezierPath(e)[0]" :interaction-width="22"/>
 <g class="route-label" :transform="'translate('+getBezierPath(e)[1]+' '+getBezierPath(e)[2]+')'" @click.stop="inspect(e.id)">
 <rect x="-63" y="-20" width="126" height="40" rx="8" fill="#101a26" :stroke="String(e.data?.color)"/>
 <text text-anchor="middle" y="-4" :fill="String(e.data?.color)">{{e.data?.name}}</text>
 <text text-anchor="middle" y="12" fill="#e1e9f4" :font-size="String(e.data?.rate).length>19?9:11">{{e.data?.rate}}</text>
 </g>
</template>
<template #node-site="{id}">
 <div class="site" @dblclick="$emit('open',id)">
 <div class="cap"><Factory/><strong>{{name(id)}}</strong><button class="nodrag" @click="$emit('open',id)">{{tr('Openen')}} <ArrowRight/></button></div>
 <small v-if="!site(id)">{{tr('Plan niet leesbaar')}}</small>
 <small v-else-if="!site(id)?.plan.machines.size">{{tr('Open de fabriek om machines toe te voegen.')}}</small>
 <template v-for="out in [false,true]" :key="String(out)">
 <div v-if="ports(id,out).length" class="sub">{{out?tr('Uitvoer · vrij'):tr('Invoer · binnen')}} <small>{{out?tr('van totaal'):tr('van benodigd')}}</small></div>
 <div v-for="p in ports(id,out)" :key="p.item" class="socket">
 <Handle :type="out?'source':'target'" :id="(out?'out-':'in-')+p.item" :position="out?Position.Right:Position.Left"/>
 <img :src="icon(p.item)" alt=""><div>{{p.item}}<small v-if="!out&&p.left>1e-6" class="empty">{{tr('Tekort')}} {{fmt(p.left)}} {{tr(transport(p.item).unit)}}</small></div>
 <strong :class="{received:!out}">{{fmt(out?p.left:p.total-p.left)}}</strong><small>/ {{fmt(p.total)}} {{tr(transport(p.item).unit)}}</small>
 </div></template>
 <div v-for="r in ordered.filter(r=>r.source===id)" :key="r.id" class="dispatch">
 <button class="nodrag" @dblclick.stop @click.stop="inspect(r.id)"><span>{{tr('UIT →')}} {{name(r.target)}}</span><b>{{r.item}} · {{fmt(rate(r.id))}} {{tr(transport(r.item).unit)}}</b></button>
 </div>
 </div>
</template>
</VueFlow>
</main></div>
</template>
<style scoped>
.route-label{pointer-events:all;cursor:pointer;font-size:11px;font-weight:600}.route-label:hover rect{fill:#294054}
.route.blocked{border-color:#ff6767}.route{flex:none}.route.chosen{box-shadow:0 0 0 1px var(--amber)}
aside{padding:16px;gap:12px}aside>button{justify-content:center}h2{margin:12px 0 0}
.dispatch button{width:calc(100% - 24px);margin:5px 12px 0;padding:7px 8px;justify-content:space-between;font-size:11px;background:#112d2b;border-color:#326961;text-align:left;overflow-wrap:anywhere}
.dispatch button:hover{border-color:var(--mint)}.dispatch span{color:#d1ede8}.dispatch b{text-align:right}
.route,.site{background:#1b2635;border:1px solid #42536a;border-radius:12px}
.route button{width:100%;border:0}.route>button{display:grid;text-align:left;gap:4px;overflow-wrap:anywhere}
.chosen{border-color:var(--amber)}.edit{padding:10px;font-size:12px}input{width:100%;margin:6px 0}.edit button,.empty{color:#ffa097}
.site{width:332px;padding-bottom:10px;box-shadow:0 12px 32px #0004;border-top:3px solid var(--amber);font-size:13px;text-align:left}
.cap,.sub,.socket{display:flex;align-items:center;gap:7px;padding:5px 16px}
.cap{background:#233043;border-radius:12px 12px 0 0;padding:12px;font-size:15px;overflow-wrap:anywhere}
.cap button,.socket strong,.sub small{margin-left:auto}.cap button{font-size:12px;padding:6px}
.sub{color:#b4c5db;font-size:12px;margin-top:6px}.socket{position:relative;font-variant-numeric:tabular-nums}
.socket small,.socket strong{white-space:nowrap}.socket img{width:24px}.site>small{padding:12px}
.socket :deep(.vue-flow__handle){background:#85baff;border:2px solid #152130;width:16px;height:16px}
.socket :deep(.source){background:var(--mint)}b,.socket strong:not(.empty){color:var(--mint)}span,.socket strong.received:not(.empty){color:#85baff}
</style>
