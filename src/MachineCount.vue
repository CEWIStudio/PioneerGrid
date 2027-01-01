<script setup lang="ts">
import {computed,ref} from 'vue'
import {includesMachine,machineTitle,minerGroup} from './machines'
import {Factory,ListFilter,ChevronRight} from '@lucide/vue'
import {language,tr} from './i18n'
import {recipes} from './model'
import type {Widget} from './account'
const props=defineProps<{types?:{name:string,count:number,active:number,paused:number}[],partial?:boolean,widget:Widget}>()
defineEmits<{inspect:[],filter:[field:'machine'|'state',value:string]}>()
const open=ref(false)
const singular=['actieve machine','stilstaande machine','gepauzeerde machine','inactieve machine zonder pauze']
const statuses=['Actief','Stilstaand','Gepauzeerd','Inactief zonder pauze']
const plural=['actieve machines','stilstaande machines','gepauzeerde machines','inactieve machines zonder pauze']
const state=computed(()=>statuses.includes(props.widget.state??'')?props.widget.state!:'Actief')
const options=computed(()=>[...new Set([...(props.types??[]).map(t=>t.name),...recipes.filter(r=>r.mw>0).map(r=>r.machine),'Miner Mk.2','Miner Mk.3',props.widget.machine].filter((m):m is string=>!!m&&m!==minerGroup))].sort())
const total=computed(()=>{
 const list=props.types?.filter(t=>includesMachine(t.name,props.widget.machine))??[]
 const sum=(key:'active'|'count'|'paused')=>list.reduce((n,t)=>n+t[key],0)
 const count=sum('count'),active=sum('active'),paused=sum('paused')
 return {count,matched:[active,count-active,paused,Math.max(0,count-active-paused)][statuses.indexOf(state.value)]}
})
</script>
<template>
 <div class="machine-head">
  <small><Factory/>{{tr(machineTitle(widget.machine))}}{{partial?tr(' · onvolledig'):''}}</small>
  <button :aria-expanded="open" :aria-label="tr('Filter')" :class="{filtered:widget.machine||state!=='Actief'}" @click="open=!open"><ListFilter/></button>
 </div>
 <button class="inspect" :aria-label="tr('Machines bekijken')+' · '+tr(machineTitle(widget.machine))" :title="tr('Machines bekijken')" @click="$emit('inspect')"><strong>{{types?total.matched+' / '+total.count:'— / —'}} {{language==='nl'?state.toLowerCase():tr((total.matched===1?singular:plural)[statuses.indexOf(state)]).toLowerCase()}}</strong><ChevronRight/></button>
 <div v-if="open" class="filters">
  <select :aria-label="tr('Machinetype')" :value="widget.machine||''" @change="$emit('filter','machine',($event.target as HTMLSelectElement).value)">
   <option value="">{{tr('Alle machines')}}</option><option :value="minerGroup">{{tr('Alle miners')}}</option><option v-for="name in options" :key="name">{{name}}</option>
  </select>
  <select :aria-label="tr('Status')" :value="state" @change="$emit('filter','state',($event.target as HTMLSelectElement).value)">
   <option v-for="s in statuses" :key="s" :value="s">{{tr(s)}}</option>
  </select>
 </div>
</template>
<style scoped>
.inspect{display:flex;justify-content:space-between;align-items:center;width:100%;padding:0;background:transparent;border:0;text-align:left;white-space:normal;color:inherit}
.inspect::after{content:'';position:absolute;inset:0;border-radius:14px}
.inspect svg{color:var(--mint);flex:none}
.inspect:hover{color:var(--mint)}
.machine-head button,.filters{position:relative;z-index:1}
.machine-head,small{display:flex;align-items:center;gap:8px;justify-content:space-between}
button{padding:5px 8px}button.filtered,button[aria-expanded=true]{color:var(--amber);border-color:var(--amber)}
strong{display:block;font-size:clamp(18px,7cqw,30px);overflow-wrap:anywhere;margin-top:6px}
.filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:7px;margin-top:12px}
select{margin:0;width:100%;min-width:0}
</style>
