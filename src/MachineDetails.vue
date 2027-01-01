<script setup lang="ts">
import {computed,onMounted,ref} from 'vue'
import {Factory,MapPinned,X} from '@lucide/vue'
import {tr,language} from './i18n'
import {fmt} from './model'
import {includesMachine,machineTitle,type MachineRow,type MachineTarget} from './machines'
import type {Widget} from './account'
const props=defineProps<{widget:Widget,data?:{session:string,at:number,machines?:MachineRow[]},offline:boolean,demo:boolean,partial?:boolean}>()
defineEmits<{close:[],locate:[target:MachineTarget]}>()
const panel=ref<HTMLDialogElement>()
onMounted(()=>panel.value?.showModal())
const filters=['Stilstaand','Gepauzeerd','Inactief zonder pauze','Actief','Alles']
const filter=ref(['Gepauzeerd','Inactief zonder pauze'].includes(props.widget.state??'')?props.widget.state!:'Stilstaand')
const query=ref('')
const machines=computed(()=>props.data?.machines?.filter(m=>includesMachine(m.name,props.widget.machine))??[])
function matches(m:MachineRow,f:string){
 if(f==='Alles')return true
 if(f==='Stilstaand')return m.state==='Inactief'||m.state==='Gepauzeerd'
 return m.state===(f==='Inactief zonder pauze'?'Inactief':f)
}
const rows=computed(()=>machines.value.filter(m=>matches(m,filter.value)&&
 [m.name,m.id,m.recipe,tr(m.reason),tr(m.detail)].join(' ').toLowerCase().includes(query.value.toLowerCase().trim())))
</script>
<template>
 <dialog ref="panel" class="details" aria-labelledby="detail-title" @close.stop="$emit('close')" @click.self="panel?.close()">
  <div class="sheet">
   <header><Factory/><h2 id="detail-title">{{tr(machineTitle(widget.machine))}}</h2>
    <button :aria-label="tr('Sluiten')" @click="panel?.close()"><X/></button></header>
   <small v-if="data">{{data.session}} · {{demo?tr('Demo'):offline?tr('Laatste meting'):tr('Live')}} · {{new Date(data.at).toLocaleString(language)}} {{partial?tr(' · onvolledig'):''}}</small>
   <nav><button v-for="f in filters" :key="f" :aria-pressed="filter===f" @click="filter=f">{{tr(f)}} · {{machines.filter(m=>matches(m,f)).length}}</button></nav>
   <input v-model="query" type="search" :aria-label="tr('Zoeken…')" :placeholder="tr('Zoeken…')">
   <div class="results">
    <p v-if="!data?.machines">{{tr('Geen machinedetails beschikbaar')}}</p>
    <p v-else-if="!rows.length">{{tr('Geen gegevens voor deze selectie.')}}</p>
    <article v-for="m in rows" :key="m.id">
     <div>
      <strong>{{m.name}} {{m.recipe?'· '+m.recipe:''}}</strong>
      <small :title="m.id">{{m.id}}</small>
      <p :class="{running:m.state==='Actief'}">{{tr(m.reason)}} {{m.reason==='Oorzaak onbekend'?'· '+tr(m.detail):m.detail}}</p>
      <small v-if="m.position">X {{fmt(m.position.x/100)}} m · Y {{fmt(m.position.y/100)}} m {{m.position.z==null?'':'· Z '+fmt(m.position.z/100)+' m'}}</small>
      <small v-else-if="!demo">{{tr('Geen bekende locatie')}}</small>
     </div>
     <button v-if="data&&m.position&&!demo" @click="$emit('locate',{id:m.id,position:m.position,name:m.name,session:data.session})"><MapPinned/>{{tr('Toon op kaart')}}</button>
    </article>
   </div>
  </div>
 </dialog>
</template>
<style scoped>
.details{width:min(820px,94vw);padding:0;max-height:92dvh;background:#151e2b;color:inherit;border:1px solid #42546a;border-radius:16px;text-align:left;white-space:normal;font-size:14px}
.details::backdrop{background:#050a12b8}
.sheet{display:flex;flex-direction:column;max-height:89dvh;padding:22px;gap:12px}
header,nav,article{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header svg{color:var(--amber)}h2{font-size:20px;margin:0 auto 0 0}
nav button{padding:7px 10px;font-size:13px}
nav [aria-pressed=true]{color:var(--amber);border-color:var(--amber);background:#35291d}
.results{overflow:auto;min-height:0}article{padding:14px 0;border-top:1px solid #303d50}
article div{flex:1;min-width:min(240px,100%);overflow-wrap:anywhere}
article button,.running{color:var(--mint)}small{display:block;color:#aabed2}
article small{margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
article p{color:#ffbc71;margin:7px 0 0}
input{margin:0;width:100%}
</style>
