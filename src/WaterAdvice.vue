<script setup lang="ts">
import {tr} from "./i18n"
import {computed,ref} from 'vue'
import {fmt,transport} from './model'
const props=defineProps<{rate:number,tier:number,lanes?:number,source?:boolean}>()
const rise=ref(0)
const models=computed(()=>props.tier===-1||props.tier>=6?[1,2]:props.tier>=3?[1]:[])
const pipes=computed(()=>models.value.map(mk=>({
 mk,count:Math.max(1,Math.ceil(props.rate/transport('Water').rates[mk-1]-1e-8))
})))
const pumps=computed(()=>models.value.map(mk=>{
 const head=mk===1?20:50
 const count=Math.ceil(Math.max(0,Number(rise.value)-10)/head)
 return {mk,head,count,total:count*(props.lanes||1),power:count*(props.lanes||1)*mk*4}
}))
</script>
<template>
 <details class="water-advice">
  <summary>{{tr('Watertransport ·')}} {{fmt(rate)}} m³/min</summary>
  <small v-if="!models.length">{{tr('Waterwinning komt beschikbaar bij Tier 3.')}}</small>
  <template v-else>
   <small>{{tr('Minimaal bij gelijkmatige verdeling over de leidingen')}}</small>
   <b>{{pipes.map(p=>p.count+' × Mk.'+p.mk).join(tr(' of '))}}</b>
   <template v-if="source&&lanes">
    <label>{{tr('Stijging vanaf de extractor (m)')}}<input v-model.number="rise" type="number" min="0" max="9999" step="1" :aria-label="tr('Stijging vanaf de extractor')"></label>
    <small v-if="rise<0||rise>9999">{{tr('Vul een hoogte van 0 tot 9999 m in.')}}</small>
    <small v-else-if="rise<=10">{{tr('Tot 10 m kan de Water Extractor zelf voldoende druk leveren.')}}</small>
    <template v-else>
     <small v-for="p in pumps" :key="p.mk">{{p.total}} {{tr('× pomp Mk.')}}{{p.mk}} · {{p.power}} {{tr('MW extra ·')}} {{p.count}} {{tr('per leiding met maximaal')}} {{p.head}} {{tr('m tussenhoogte.')}}</small>
     <small>{{tr('Gebruik de hoogste stijging van het traject. Plaats de eerste pomp binnen de eerste 10 m en verdeel de rest over de klim. Alleen advies, het stroomverbruik blijft ongewijzigd.')}}</small>
    </template>
    <a href="https://satisfactory.wiki.gg/wiki/Pipeline_Pump" target="_blank" rel="noopener">{{tr('Pompen en opvoerhoogte ↗')}}</a>
   </template>
   <small v-else-if="source">{{tr('Een Water Extractor heeft één uitgang en levert tot 10 m opvoerhoogte. Klik op de waterlijn om een stijging te berekenen.')}}</small>
   <a href="https://satisfactory.wiki.gg/wiki/Pipeline" target="_blank" rel="noopener">{{tr('Leidingen op de wiki ↗')}}</a>
  </template>
 </details>
</template>
<style scoped>
.water-advice{border:1px solid var(--line);border-radius:8px;background:#0e1722;padding:10px;font-size:13px;margin:12px 0}
summary{cursor:pointer;color:#94d9ff;font-weight:600}
small,b,a{display:block;margin-top:8px}
a{font-size:12px;color:var(--mint)}
</style>
