<script setup lang="ts">
import {messageText,tr} from "./i18n"
import type {MachineTarget} from './machines'
import {ref,computed,provide,watch} from 'vue'
import {useJourneys,journeyKey} from './journeys'
import {useSync,syncKey} from './sync'
import {entry,type World} from './account'
import ModeSwitch from './ModeSwitch.vue'
import LiveDashboard from './LiveDashboard.vue'
import App from './App.vue'
import WorldMap from './WorldMap.vue'
const live=ref<InstanceType<typeof LiveDashboard>>()
import WorldGrid from './WorldGrid.vue'
import {roleNames} from './collaboration'
import {Network} from '@lucide/vue'
const gridOpen=ref(false)
const mapOpen=ref(false)
const target=ref<MachineTarget>()
watch(mapOpen,open=>{if(!open)target.value=undefined})
function openMap(machine?:MachineTarget){
 target.value=machine
 mapOpen.value=true
}
const mapSite=ref(''),mapRoute=ref('')
function routeMap(id:string,route:string){
 mapSite.value=id
 mapRoute.value=route
 mapOpen.value=true
}
function pin(p?:{x:number,y:number},id=state.value.active){const f=state.value.items.find(f=>f.id===id);if(f){f.pin=p}}
const props=defineProps<{remoteKey:number,world:World,error:string,status:string}>()
defineEmits<{menu:[],dashboard:[]}>()
const sync=useSync(()=>props.world.progress,props.world)
provide(syncKey,sync)
const trips=useJourneys(props.world)
provide(journeyKey,trips)
defineExpose({liveOpen:()=>live.value?.liveOpen(),showDashboard:()=>live.value?.show(),syncTrips:()=>trips.update()})
const state=computed(()=>props.world)
const current=computed(()=>state.value.items.find(f=>f.id===state.value.active)!)
function save(raw:string){
 if(props.world.role==='viewer')return
 current.value.raw=raw
 current.value.name=JSON.parse(raw).name

}
function create(raw:string){
 const f=entry(raw,tr('IJzerproductie'))
 state.value.items.push(f)
 state.value.active=f.id
 gridOpen.value=false
}
function remove(){
 if(!confirm(messageText('Fabriek “{name}” verwijderen? Dit kan niet ongedaan worden gemaakt.',{name:current.value.name})))return
 const items=state.value.items.filter(f=>f.id!==state.value.active)
 if(!items.length)items.push(entry(JSON.stringify({version:1,name:tr('Nieuwe fabriek'),nodes:[],edges:[]})))
 state.value.routes=state.value.routes?.filter(r=>r.source!==state.value.active&&r.target!==state.value.active)
 Object.assign(state.value,{items,active:items[0].id})
}
</script>
<template>
 <LiveDashboard @map="openMap" ref="live" :world="world" :status="error||status"/>
 <WorldMap v-if="mapOpen" :key="target?.id" :target="target" :save-world="world" v-model:map-layer="world.mapLayer" :world-name="world.name" :status="error||status" :layers="world.layers" @layers="world.layers=$event" :items="state.items" :active="gridOpen&&mapSite&&!target?mapSite:state.active" :from-grid="gridOpen&&!target" @pin="(p,id)=>pin(p,id||(gridOpen?mapSite:state.active))" @back="mapOpen=false" @open="state.active=$event;mapOpen=false;gridOpen=false"><template #mode><ModeSwitch :recording="!!live?.recording" @planner="mapOpen=false" @monitor="$emit('dashboard')"/></template><template #profile><slot name="profile"/></template></WorldMap>
 <WorldGrid :key="remoteKey" v-else-if="gridOpen" :initial-route="mapRoute" @map="routeMap" :world="world" :status="error||status" @open="state.active=$event;gridOpen=false" @create="create">
 <template #mode><ModeSwitch :recording="!!live?.recording" @planner="gridOpen=false" @monitor="$emit('dashboard')"/></template><template #profile><slot name="profile"/></template>
 </WorldGrid>
 <App :role="world.role" v-else :routes="world.routes??[]" @overview="mapRoute='';gridOpen=true" :world-name="world.name" :progress="world.progress" :status="status" :sites="state.items" :active="state.active" @switch-site="state.active=$event" @map="mapOpen=true" :key="state.active+':'+remoteKey" :raw="current.raw" :error="error" @save="save" @create="create" @remove="remove">
  <template #mode><ModeSwitch :recording="!!live?.recording" @planner="mapOpen=false" @monitor="$emit('dashboard')"/></template><template #profile><slot name="profile"/></template>
  <button v-if="sync.active.value" class="sync-state" :title="tr(sync.error.value||sync.status.value)" @click="sync.stop">{{sync.error.value?tr('Controle mislukt'):sync.mode.value==='auto'?tr('Autosaves'):tr('Live')}} {{tr('· Stoppen')}}</button>
  <button class="world-button" @click="$emit('menu')" :aria-label="tr('Profiel en werelden')"><span>◈</span> {{world.name}}{{world.role?' · '+tr(roleNames[world.role]):''}} <b>›</b></button>
  <button class="overview" @click="mapRoute='';gridOpen=true"><Network/>{{tr('Fabrieksoverzicht')}} <b>{{state.items.length}}</b></button>
  <select v-model="state.active" :aria-label="tr('Actieve fabriek')">
   <option v-for="(f,i) in state.items" :key="f.id" :value="f.id">{{i+1}} · {{f.name||tr('Naamloos')}}</option>
  </select>
 </App>
</template>

<style scoped>
.overview{width:100%;color:var(--mint);font-weight:600}.overview b{margin-left:auto}
.sync-state{color:var(--mint);width:100%;margin-bottom:6px;justify-content:center}
</style>
