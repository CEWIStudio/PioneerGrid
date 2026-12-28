<script setup lang="ts">
import {tr,language} from "./i18n"
import {computed,onMounted,ref} from 'vue'
import {Check,LockKeyhole,X,ChevronRight} from '@lucide/vue'
import {fmt,icon} from './model'
import {estimate,duration,type Product} from './hubEstimate'
export type Bag={location?:{x:number,y:number},id:string,name:string,items:Record<string,number>}
export type HubStep={id:string,name:string,tier:number,done:boolean,locked:boolean,costs:{name:string,total:number|null,left:number|null}[]}
const props=defineProps<{initial?:string,products:Product[],missing:string[],bags?:Bag[]|null,steps:HubStep[],session:string,at?:number,demo:boolean,stale:boolean}>()
defineEmits<{close:[]}>()
const dialog=ref<HTMLDialogElement>()
onMounted(()=>dialog.value?.showModal())
const groups=computed(()=>Array.from(new Set(props.steps.map(s=>s.tier)),tier=>{
 const list=props.steps.filter(s=>s.tier===tier)
 return {tier,list,count:list.filter(s=>s.done).length}
}))
const available=(s:HubStep)=>!s.done&&!s.locked
function preferred(list:HubStep[]){
 return list.find(s=>available(s)&&s.costs.some(c=>c.left!=null&&c.total!=null&&c.left<c.total))
  ??list.find(available)??list[0]
}
const choice=ref(props.initial??'')
const selected=computed(()=>props.steps.find(s=>s.id===choice.value)??preferred(props.steps))
const group=computed(()=>groups.value.find(g=>g.tier===selected.value?.tier))
const status=(s:HubStep)=>s.done?'Afgerond':s.locked?'Vergrendeld':'Beschikbaar'
import {pool} from './advice'
const player=ref(props.initial?'team':'')
const bag=computed(()=>props.bags?.find(b=>b.id===player.value)??(!player.value&&props.bags?.length===1?props.bags[0]:undefined))
const rows=computed(()=>estimate(selected.value?.costs??[],props.products,props.missing,player.value==='none'?{}:player.value==='team'?pool(props.bags):bag.value?.items))
const eta=computed(()=>{
 const times=rows.value.map(r=>r.seconds)
 if(times.includes(Infinity))return 'Geen eindtijd · onvoldoende netto productie'
 if(times.includes(null))return 'Eindtijd onbekend'
 const max=Math.max(...times as number[])
 return max?'Nog circa '+duration(max)+' produceren':'Alle materialen beschikbaar'
})
const amount=(n:number|null)=>n===null?'—':fmt(n)
</script>
<template>
 <dialog ref="dialog" class="hub" :aria-label="tr('HUB-mijlpalen')" @close.stop="$emit('close')" @click.self="dialog?.close()">
  <div class="sheet">
   <div class="heading">
    <div><small>{{session}} · {{demo?'Demo':stale?tr('Verbinding onderbroken · laatste meting'):tr('Live via FRM')}} {{!demo&&at?new Date(at).toLocaleTimeString(language):''}}</small>
     <h2>{{tr('HUB-mijlpalen')}}</h2></div>
    <button :aria-label="tr('Mijlpalen sluiten')" @click="dialog?.close()"><X/></button>
   </div>
   <template v-if="group&&selected">
    <nav :aria-label="tr('Tiers')">
     <button v-for="g in groups" :key="g.tier" :aria-pressed="g===group" @click="choice=preferred(g.list).id">
      {{tr('Tier')}} {{g.tier}}<small :class="{done:g.count===g.list.length}">{{g.count}} / {{g.list.length}}</small>
     </button>
    </nav>
    <div class="columns">
     <div class="steps">
      <button v-for="s in group.list" :key="s.id" :aria-pressed="selected.id===s.id" @click="choice=s.id">
       <Check v-if="s.done" class="done"/><LockKeyhole v-else-if="s.locked"/><ChevronRight v-else/>
       <span>{{s.name}}<small>{{tr(status(s))}}</small></span>
      </button>
     </div>
     <section>
      <small>{{tr('Tier')}} {{selected.tier}} · {{tr(status(selected))}}</small>
      <h3>{{selected.name}}</h3>
      <p v-if="selected.done" class="done">{{tr('Deze mijlpaal is afgerond.')}}</p>
      <p v-else-if="selected.locked">{{tr('Deze mijlpaal is nog vergrendeld.')}}</p>
      <p v-else-if="selected.costs.length&&selected.costs.every(c=>c.left===0)" class="done">{{tr('Alle materialen zijn ingeleverd.')}}</p>
      <div class="summary" v-if="!selected.done&&rows.length">
       <strong v-if="!stale||demo">{{tr(eta)}}</strong>
       <label>{{tr('Inventaris')}}
        <select :value="player||bag?.id||''" @change="player=($event.target as HTMLSelectElement).value">
         <option v-if="!bag" value="" disabled>{{bags===undefined?tr('Ophalen…'):bags?.length?tr('Kies speler'):tr('Niet beschikbaar')}}</option>
         <option v-if="bags" value="team">{{tr('Opslag + team')}}</option>
         <option v-for="p in bags" :key="p.id" :value="p.id">{{p.name}}</option>
         <option value="none">{{tr('Alleen opslag')}}</option>
        </select>
       </label>
      </div>
      <div class="scroll" v-if="rows.length">
       <table>
        <thead><tr><th>{{tr('Materiaal')}}</th><th>{{tr('Totaal')}}</th><th>{{tr('Nog inleveren')}}</th>
         <template v-if="!selected.done"><th>{{tr('Opslag')}}</th><th>{{tr('Inventaris')}}</th><th>{{tr('Te maken')}}</th><th>{{tr('Netto/min')}}</th><th>{{tr('Wachttijd')}}</th></template>
        </tr></thead>
        <tbody><tr v-for="c in rows" :key="c.name">
         <td><div class="item"><img :src="icon(c.name)" alt="" @error="($event.target as HTMLImageElement).hidden=true">{{c.name}}</div></td>
         <td>{{amount(c.total)}}</td><td>{{amount(c.left)}}</td>
         <template v-if="!selected.done">
          <td>{{amount(c.stock)}}</td><td>{{player==='none'?'—':amount(c.bag)}}</td>
          <td class="need" :class="{done:c.need===0}">{{amount(c.need)}}</td>
          <td>{{amount(c.rate)}}</td><td :class="{done:c.need===0}">{{stale&&!demo?'—':tr(duration(c.seconds))}}</td>
         </template>
        </tr></tbody>
       </table>
      </div>
      <p v-else>{{tr('Geen materiaalkosten gemeld.')}}</p>
      <small v-if="!selected.done">{{tr('De schatting gaat uit van gelijktijdige productie na aftrek van machineverbruik. Alle getelde voorraad is beschikbaar voor deze mijlpaal. Transport en handwerk zijn niet meegerekend.')}}</small>
      <small v-if="!selected.done&&rows.some(r=>r.rate===null||r.need===null)">{{tr('Gegevens ontbreken. Kies eventueel ‘Alleen opslag’ om zonder inventaris te rekenen.')}}</small>
     </section>
    </div>
   </template>
   <p v-else>{{tr('Geen mijlpalen ontvangen.')}}</p>
  </div>
 </dialog>
</template>
<style scoped>
.hub{margin:auto;padding:0;width:min(1200px,96vw);max-height:92dvh;background:#131d2b;color:#edf4ff;border:1px solid #39485c;border-radius:16px;box-shadow:0 20px 70px #0008}
.hub::backdrop{background:#050a12bd;backdrop-filter:blur(4px)}
.sheet{padding:clamp(12px,3vw,26px)}
.heading,.item{display:flex;align-items:center;gap:8px}.heading{justify-content:space-between}
h2,h3{margin:5px 0 12px;font-size:22px}
small{display:block;color:#a6bad0;font-size:12px;line-height:1.55}.heading small,.hub .done{color:var(--mint)}
nav{display:flex;flex-wrap:wrap;gap:5px;margin:10px 0 20px}
nav button{display:grid;gap:2px;flex:1;white-space:nowrap;justify-items:center;padding:8px;font-size:13px}
button[aria-pressed=true]{border-color:var(--amber);color:var(--amber);background:#302b24}
.columns{display:grid;grid-template-columns:minmax(190px,23%) 1fr;gap:18px}
.steps{display:grid;gap:6px;align-content:start}.steps button{text-align:left;white-space:normal}
svg{width:17px;height:17px;flex:none}
section{padding:18px;border-radius:10px;background:#0e1621;min-width:0}
table{width:100%;margin:16px 0;border-collapse:collapse;font-variant-numeric:tabular-nums}
th,td{text-align:right;padding:9px 3px;border-bottom:1px solid #283545}th{font-size:12px;color:#a6bad0}th:first-child,td:first-child{text-align:left}td.need{font-weight:bold;color:var(--amber)}img{width:33px;height:33px;object-fit:contain}
.summary,.summary label{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.summary{justify-content:space-between;color:var(--mint)}.summary label{color:#a6bad0;font-size:13px}.summary select{padding:6px;max-width:180px}.scroll{overflow:auto}.scroll table{min-width:655px}.scroll th{padding:7px}.scroll td{padding:9px 7px}.scroll td:last-child{white-space:nowrap}
@media(max-width:980px){.columns{grid-template-columns:1fr}.steps{grid-template-columns:repeat(2,minmax(0,1fr))}section{padding:10px}table{font-size:12px}.item{overflow-wrap:anywhere}}
</style>
