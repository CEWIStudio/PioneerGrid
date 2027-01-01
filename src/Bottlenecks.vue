<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {MapPinned,ChevronLeft,ChevronRight} from '@lucide/vue'
import {fmt,transport} from './model'
import {tr,language} from './i18n'
import type {Advice} from './useAdvice'
import type {MachineTarget} from './machines'

const props=defineProps<{a:Advice}>()
defineEmits<{locate:[target:MachineTarget]}>()
const key=ref(''),id=ref('')
const index=computed(()=>Math.max(0,props.a.findings.findIndex(f=>f.key===key.value)))
const issue=computed(()=>props.a.findings[index.value])
const machine=computed(()=>issue.value?.rows.find(m=>m.id===id.value)??issue.value?.rows[0])
watch(()=>issue.value?.key,()=>{id.value=''})
const belt=computed(()=>issue.value?.belt)
const unit=computed(()=>transport(issue.value?.flow?.name??'').unit)
const rate=(value:number|null)=>value===null?'—':fmt(value)
</script>
<template>
 <section class="analysis">
  <div class="controls">
   <strong>{{tr('Knelpuntanalyse')}}</strong>
   <template v-if="a.findings.length>1">
    <button :aria-label="tr('Vorige')" @click="key=a.findings[(index+a.findings.length-1)%a.findings.length].key"><ChevronLeft/></button>
    <span>{{index+1}} / {{a.findings.length}}</span>
    <button :aria-label="tr('Volgende')" @click="key=a.findings[(index+1)%a.findings.length].key"><ChevronRight/></button>
   </template>
  </div>
  <small v-if="a.offline&&a.d">{{tr('Laatste meting')}} · {{new Date(a.d.at).toLocaleString(language)}}</small>
  <small v-if="a.partial">{{tr('Onvolledige meting. Saldo onbekend.')}}</small>
  <small v-if="a.d?.belts&&!a.partial">
   {{tr('Banden en liften')}} · {{a.d.belts.checked}} / {{a.d.belts.total}} {{tr('gecontroleerd')}}
   <template v-if="a.d.belts.partial||a.d.belts.checked<a.d.belts.total"> · {{tr('Verbindingen of debieten deels onbekend')}}</template>
  </small>
  <template v-if="issue">
   <select v-if="a.findings.length>1" :aria-label="tr('Knelpunt')" :value="issue.key" @change="key=($event.target as HTMLSelectElement).value">
    <option v-for="f in a.findings" :key="f.key" :value="f.key">{{f.detail}} · {{tr(f.title)}}</option>
   </select>
   <b v-else>{{issue.detail}}</b>
   <strong class="warning">{{tr(issue.title)}} <span v-if="issue.gap">· −{{fmt(issue.gap)}} {{tr(unit)}}</span></strong>
   <template v-if="belt">
    <b> Mk.{{belt.mk}} → {{belt.upgrade?'Mk.'+belt.upgrade:tr('Parallelle lijnen')}} · {{fmt(belt.speed)}} / {{fmt(belt.required)}} {{tr('st/min')}}</b>
    <small>{{tr('Capaciteit / benodigd bij volle belasting')}} · {{belt.id}}</small>
    <button v-if="belt.first&&a.d" @click="$emit('locate',{segment:true,id:'belt-'+belt.id,position:belt.first,name:belt.id,session:a.d.session})"><MapPinned/>{{tr('Begin op kaart')}}</button>
    <small v-for="p in [belt.first,belt.last].filter(Boolean)" :key="JSON.stringify(p)">X {{fmt(p!.x/100)}} · Y {{fmt(p!.y/100)}} {{p!.z===null?'':'· Z '+fmt(p!.z/100)}} m</small>
   </template>
   <template v-if="issue.flow">
    <div class="rates">
     <span>{{tr(unit)}}</span><span>{{tr('Productie')}}</span><span>{{tr('Verbruik')}}</span>
     <span>{{tr('Huidig')}}</span><b>{{rate(issue.flow.made)}}</b><b>{{rate(issue.flow.used)}}</b>
     <span>{{tr('Maximum')}}</span><b>{{rate(issue.flow.supply)}}</b><b>{{rate(issue.flow.demand)}}</b>
    </div>
    <small>{{tr('Wereldtotaal zonder gepauzeerde machines. Brandstof en transport vallen buiten de balans.')}}</small>
   </template>
   <p>{{tr(issue.action)}}</p>
   <template v-if="machine">
    <select v-if="issue.rows.length>1" :aria-label="tr('Betrokken machines')" :value="machine.id" @change="id=($event.target as HTMLSelectElement).value">
     <option v-for="(m,i) in issue.rows" :key="m.id" :value="m.id">{{i+1}} · {{m.name}} · {{m.recipe}} · {{tr(m.reason)}}</option>
    </select>
    <small v-else-if="issue.flow">{{machine.name}} · {{machine.recipe}} · {{tr(machine.reason)}}</small>
    <button v-if="machine.position&&a.d&&!a.demo" @click="$emit('locate',{id:machine.id,position:machine.position,name:machine.name,session:a.d.session})"><MapPinned/>{{tr('Toon op kaart')}}</button>
   </template>
  </template>
  <small v-else>{{tr('Geen knelpunt aantoonbaar met deze meting.')}}</small>
 </section>
</template>
<style scoped>
.analysis{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:12px;border:1px solid #36515a;background:#0d1924;border-radius:10px;font-size:13px}
.controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap;color:var(--mint)}
.controls strong{margin-right:auto}
button{justify-self:start;padding:5px 8px;color:var(--mint)}
svg{width:15px;height:15px}
select{width:100%;min-width:0;margin:0;padding:7px;text-overflow:ellipsis}
.rates{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;text-align:right;font-variant-numeric:tabular-nums}
.rates :nth-child(3n+1){text-align:left}
span,small{color:#afc1d6}
.warning,.warning span{color:#ffb070}
p{margin:0;line-height:1.45}
</style>
