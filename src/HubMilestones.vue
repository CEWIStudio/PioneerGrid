<script setup lang="ts">
import {tr,language} from "./i18n"
import {computed,onMounted,ref} from 'vue'
import {LockKeyhole,X,ChevronRight} from '@lucide/vue'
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
 return max?tr('Nog circa {time} produceren').replace('{time}',duration(max).replace(' u',tr(' u'))):'Alle materialen beschikbaar'
})
const amount=(n:number|null)=>n===null?'—':fmt(n)
</script>
<template>
 <dialog ref="dialog" class="hub" :aria-label="tr('HUB-mijlpalen')" @close.stop="$emit('close')" @click.self="dialog?.close()">
  <div class="hub-sheet">
   <div class="heading">
    <div><small>{{demo?session.replace(/ · Demo$/, ''):session}} · {{demo?tr('Demo'):stale?tr('Verbinding onderbroken · laatste meting'):tr('Live via FRM')}} {{!demo&&at?new Date(at).toLocaleTimeString(language):''}}</small>
     <h2>{{tr('HUB-mijlpalen')}}</h2></div>
    <button :aria-label="tr('Mijlpalen sluiten')" @click="dialog?.close()"><X/></button>
   </div>
   <template v-if="group&&selected">
    <nav :aria-label="tr('Tiers')">
     <button v-for="g in groups" :key="g.tier" :aria-pressed="g===group" @click="choice=preferred(g.list).id">
      <span>{{tr('Tier')}} {{g.tier}}</span><small :class="{done:g.count===g.list.length}">{{g.count}} / {{g.list.length}}</small>
     </button>
    </nav>
    <div class="columns">
     <div class="milestones" :key="group.tier">
      <button v-for="s in group.list" :key="s.id" :aria-pressed="selected.id===s.id" @click="choice=s.id">
       <span v-if="s.done" class="marker" aria-hidden="true"/><LockKeyhole v-else-if="s.locked"/><ChevronRight v-else/>
       <span>{{s.name}}<small :class="{done:s.done}">{{tr(status(s))}}</small></span>
      </button>
     </div>
     <section :key="selected.id">
      <small>{{tr('Tier')}} {{selected.tier}} · {{tr(status(selected))}}</small>
      <h3>{{selected.name}}</h3>
      <p v-if="selected.done" class="done">{{tr('Deze mijlpaal is afgerond.')}}</p>
      <p v-else-if="selected.locked">{{tr('Deze mijlpaal is nog vergrendeld.')}}</p>
      <p v-else-if="selected.costs.length&&selected.costs.every(c=>c.left===0)" class="done">{{tr('Alle materialen zijn ingeleverd.')}}</p>
      <div class="estimate" v-if="!selected.done&&rows.length">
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
       <table :class="{finished:selected.done}">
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
.hub{
 margin:auto;padding:0;width:min(1200px,96vw);height:min(760px,92dvh);overflow:hidden;
 background:#131d2b;color:#edf4ff;border:1px solid #39485c;border-radius:16px;box-shadow:0 20px 70px #0008;
 --complete:#65e5a0;
}
.hub::backdrop{background:#050a12bd;backdrop-filter:blur(4px)}
.hub-sheet{height:100%;padding:clamp(12px,2vw,26px);display:grid;grid-template-rows:auto auto minmax(0,1fr);gap:18px}
.heading,.item{display:flex;align-items:center;gap:8px;min-width:0}
.heading{justify-content:space-between}
.heading>div{min-width:0}
.heading small{color:var(--mint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
h2,h3{margin:4px 0 0;font-size:22px;overflow-wrap:anywhere}
small{display:block;color:#a6bad0;font-size:12px;line-height:1.55}
nav{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:5px}
nav button{display:grid;gap:2px;white-space:nowrap;justify-items:center;padding:8px 2px;font-size:13px}
button[aria-pressed=true]{border-color:var(--amber);color:var(--amber);background:#302b24}
button .done,p.done{color:var(--complete)}
.marker,nav .done::before,p.done::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--complete);margin-right:6px;vertical-align:1px}
.marker{justify-self:center;margin:0}
.columns{display:grid;grid-template-columns:minmax(210px,23%) minmax(0,1fr);gap:18px;min-height:0}
.milestones{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;align-content:start;overflow:auto;scrollbar-gutter:stable}
.milestones button{display:grid;grid-template-columns:17px minmax(0,1fr);width:100%;min-height:56px;text-align:left;white-space:normal;overflow-wrap:anywhere;padding:7px 10px}
svg{width:17px;height:17px}
section{padding:18px;border-radius:10px;background:#0e1621;min-width:0;overflow:auto;scrollbar-gutter:stable}
.estimate{display:flex;gap:12px;align-items:center;justify-content:space-between;color:var(--mint);margin:18px 0}
.estimate strong{font-size:18px}
.estimate label{display:grid;gap:4px;color:#a6bad0;font-size:13px;flex:0 0 180px}
.estimate select{width:100%;padding:6px}
.scroll{overflow:auto;margin:16px 0}
table{width:100%;min-width:730px;table-layout:fixed;border-collapse:collapse;font-variant-numeric:tabular-nums}
th,td{text-align:right;padding:8px 5px;border-bottom:1px solid #283545;overflow-wrap:anywhere}
th{font-size:12px;color:#a6bad0;vertical-align:bottom;hyphens:auto}
th:first-child,td:first-child{width:23%;text-align:left;padding-left:0}
th:last-child,td:last-child{width:15%;padding-right:0}
th:nth-child(3){width:13%}
.finished{min-width:0}
.finished th:first-child{width:50%}
.finished th:nth-child(3){width:25%}
td.need{font-weight:bold;color:var(--amber)}
td.done{color:var(--mint)}
img{width:33px;height:33px;object-fit:contain;flex:none}
@media(max-width:980px){
 .hub-sheet{gap:10px}
 .columns{grid-template-columns:minmax(0,1fr);grid-template-rows:min(24dvh,186px) minmax(0,1fr);gap:10px}
 .milestones{grid-template-columns:repeat(2,minmax(0,1fr))}
 section{padding:12px}
 table{font-size:12px}
}
@media(max-width:680px){
 nav{grid-template-columns:repeat(5,minmax(0,1fr))}
 nav button{padding:3px 0;font-size:12px}
 .milestones button{font-size:12px;gap:5px;padding:5px}
 .estimate{display:grid;grid-template-columns:minmax(0,1fr)}
 h2,h3{font-size:18px}
}
@media(max-height:540px){
 .hub-sheet{overflow:auto;grid-template-rows:auto auto minmax(350px,1fr)}
}
</style>
