<script setup lang="ts">
import {messageText,tr,language} from "./i18n"
import Brand from "./Brand.vue"
import {journeyKey} from './journeys'
import Insight from './Insight.vue'
import {useAdvice} from './useAdvice'
import {extras,type Issue} from './advice'
import {computed,watch,ref,onUnmounted,inject} from 'vue'
import {Clock3,MapPinned,Activity,PanelsTopLeft,RefreshCw,X,Zap,Factory,Boxes,TrainFront} from '@lucide/vue'
import HubMilestones,{type HubStep,type Bag} from './HubMilestones.vue'
import {tiers} from './progress'
import ProductFilter from './ProductFilter.vue'
import WidgetBoard from './WidgetBoard.vue'
import ModeSwitch from './ModeSwitch.vue'
import Trends from './Trends.vue'
import MachineDetails from './MachineDetails.vue'
import {demoMachines,type MachineRow,type MachineTarget} from './machines'
import MachineCount from './MachineCount.vue'
import {api,type World} from './account'
import {demoData,demoHistory} from './demo'
import {fmt,transport,icon} from './model'
const emit=defineEmits<{map:[target?:MachineTarget]}>()
const inspecting=ref<import('./account').Widget>()
function locate(target:MachineTarget){
 inspecting.value=undefined
 panel.value?.close()
 emit('map',target)
}
const props=defineProps<{world:World,status:string}>()
const {data:journeyStatus}=inject(journeyKey)!
const demo=ref(false)
const preview=ref(false),editing=ref(false)
const blocked=computed(()=>!preview.value&&!editing.value&&!offline.value&&!data.value)
function customize(){
 historyOpen.value=false
 preview.value=true
 editing.value=!editing.value
}
const recording=ref(''),historyOpen=ref(false),saved=ref(0),notice=ref('')
async function record(d:Data){
 if(demo.value||!recording.value)return
 if(d.session!==recording.value){
  recording.value=''
  notice.value='Registratie gestopt omdat de actieve spelsessie is gewijzigd.'
  return
 }
 try{
  await api('record',{world:props.world.id,session:d.session,at:d.at})
  saved.value=d.at
  notice.value=''
 }catch{notice.value='Meting niet opgeslagen. De volgende meting wordt opnieuw geprobeerd.'}
}
function toggleRecord(){
 if(demo.value)return
 notice.value=''
 if(recording.value){recording.value='';return}
 if(data.value&&!offline.value){
  recording.value=data.value.session
  void record(data.value)
 }
}
type Grid={id:number,made:number,used:number,capacity:number,peak:number,trip:boolean,battery:number|null}
function playtime(seconds:number){
 return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}
type Data={playSeconds?:number|null,paused?:boolean,machines?:MachineRow[],issues?:Issue[],session:string,at:number,missing:string[],grids?:Grid[],
 products:{name:string,made:number,used:number,max:number,stock:number}[],
 types:{name:string,count:number,active:number,paused:number,power:number}[],
 storage?:number,generators?:number,trains?:number,derailed?:number,drones?:number,vehicles?:number,coupons?:number,
 elevator?:{name:string,total:number,left:number}[]}
const panel=ref<HTMLDialogElement>(),data=ref<Data>(),busy=ref(false),offline=ref(false)
const samples=ref<{time:number,made:number,used:number,capacity:number}[]>([])
const maximum=computed(()=>Math.max(1,...samples.value.flatMap(s=>[s.made,s.used,s.capacity])))
function line(key:'made'|'used'|'capacity'){
 const points=samples.value
 const start=points[0]?.time??0
 const span=Math.max(10000,(points.at(-1)?.time??start)-start)
 return points.map(p=>((p.time-start)*800/span)+','+(142-135*p[key]/maximum.value)).join(' ')
}
const power=computed(()=>data.value?.grids?.reduce((a,g)=>({made:a.made+g.made,used:a.used+g.used,capacity:a.capacity+g.capacity}),{made:0,used:0,capacity:0}))

const partial=computed(()=>data.value?.missing.some(n=>['Winning','Productie'].includes(n)))
const totals=computed(()=>{const d=data.value??{} as Partial<Data>;return [
 ['Generatoren',d.generators],['Opslagcontainers',d.storage],['Treinen',d.trains],['Ontspoord',d.derailed],['Voertuigen',d.vehicles],['Drones',d.drones],['AWESOME-coupons',d.coupons]
]})
let timer=0,version=0
function switchMode(){
 if(recording.value)return
 const start=!demo.value
 close()
 preview.value=editing.value=historyOpen.value=false
 demo.value=start
 panel.value!.scrollTop=0
 void refresh()
}
function close(){
 inspecting.value=undefined
 hubOpen.value=false
 if(recording.value)return
 demo.value=false
 version++
 clearTimeout(timer)
 data.value=undefined
 samples.value=[]
 busy.value=offline.value=false
}
async function refresh(){
 if(busy.value||(!panel.value?.open&&!recording.value))return
 clearTimeout(timer)
 if(demo.value){
  const at=Date.now()
  const sample=demoData(at)
  data.value={...sample,machines:demoMachines(sample.types)}
  samples.value=demoHistory(at,10).points
  timer=window.setTimeout(refresh,10000)
  return
 }
 const v=version
 busy.value=true
 try{
  const fresh:Data=await api('dashboard',undefined,'GET',props.world)
  if(v!==version)return
  if(fresh.session!==data.value?.session||offline.value)samples.value=[]
  if(fresh.session!==data.value?.session)hubOpen.value=false
  data.value=fresh
  void checkTier(fresh.session,v)
  offline.value=false
  await record(fresh)
  if(v!==version)return
  if(!power.value)samples.value=[]
  else if(samples.value.at(-1)?.time!==fresh.at)samples.value=[...samples.value,{time:fresh.at,...power.value}].filter(p=>p.time>=fresh.at-600000)
 }catch{
  if(v!==version)return
  offline.value=true
  if(!data.value){
   const cached=await api('last?feed=dashboard',undefined,'GET',props.world).catch(()=>null)
   if(v===version&&cached?.at)data.value=cached
  }
 }
 finally{
  if(v===version){
   busy.value=false
   timer=window.setTimeout(refresh,10000)
  }
 }
}
function show(){
 preview.value=editing.value=historyOpen.value=false
 const ticket=version
 if(!data.value&&!demo.value){
  void api('last?feed=dashboard',undefined,'GET',props.world).then(cached=>{
   if(ticket===version&&!data.value&&cached?.at){
    offline.value=true
    data.value=cached
   }
  }).catch(()=>{})
 }
 panel.value?.showModal()
 panel.value!.scrollTop=0
 refresh()
}
const stock=computed(()=>data.value?.products.filter(p=>p.stock>0).sort((a,b)=>b.stock-a.stock).slice(0,8)??[])
const idle=computed(()=>data.value?.types.filter(t=>t.active<t.count).sort((a,b)=>(b.count-b.active)-(a.count-a.active))??[])
const warnings=computed(()=>{
 const d=data.value
 if(!d)return []
 const messages:string[]=[]
 for(const g of d.grids??[]){
  if(g.trip)messages.push(messageText('Net {id} · zekering uitgevallen',{id:g.id}))
  else if(g.used>g.capacity)messages.push(messageText('Net {id} · verbruik boven capaciteit',{id:g.id}))
 }
 if(d.derailed)messages.push(tr('Ontspoorde treinen')+' · '+d.derailed)
 return messages
})
const hubOpen=ref(false),tierStale=ref(false)
const demoSteps=computed<HubStep[]>(()=>tiers.flat().map(s=>({
 id:s.id,name:s.name,tier:s.tier,done:s.tier<6,locked:s.tier>6,
 costs:s.costs.map(c=>({name:c.name,total:c.count,left:s.tier<6?0:c.count}))
})))
const initial=ref('')
function openHub(id=''){
 initial.value=id
 hubOpen.value=true
 if(!demo.value&&data.value)void checkTier(data.value.session,version,true)
}
const liveTier=ref<{bags?:Bag[]|null,milestones:HubStep[],at:number,tier:number,done:number,total:number,session:string}>()
const needsHub=computed(()=>!!props.world.widgets?.some(w=>['assistant','next','team','resources'].includes(w.id)))
watch(needsHub,on=>{if(on&&data.value&&!demo.value&&!offline.value)void checkTier(data.value.session,version,true)})
const demoBags:Bag[]=[{id:'demo',name:'Nova',items:{'Iron Plate':75,'Concrete':90},location:{x:-62537,y:228043}},{id:'demo2',name:'Atlas',items:{'Iron Plate':40},location:{x:-60900,y:228000}}]
const advice=useAdvice(()=>({
 world:props.world,data:data.value,demo:demo.value,offline:offline.value,
 steps:demo.value?demoSteps.value:offline.value||tierStale.value||liveTier.value?.session!==data.value?.session?[]:liveTier.value?.milestones??[],
 bags:demo.value?demoBags:offline.value||tierStale.value||liveTier.value?.session!==data.value?.session?undefined:liveTier.value?.bags,
 vehicles:demo.value?[{name:'Dune Express',id:'1',vehicle:'demo',mode:'train',stops:['Foundry','Assembly'],next:'Assembly',seconds:240,stationary:35,validTrips:5,flows:[{name:'Steel Beam',rate:120}]}]:journeyStatus.value.session===data.value?.session?journeyStatus.value.vehicles:[]
}))
let checked=0
let tierRequest=0
async function checkTier(session:string,v:number,force=false){
 if(!force&&!needsHub.value&&!hubOpen.value&&liveTier.value?.session===session&&Date.now()-checked<60000)return
 const request=++tierRequest
 checked=Date.now()
 try{
  const result=await api(hubOpen.value||needsHub.value?'frm?hub=1':'frm',undefined,'GET',props.world)
  if(v!==version||request!==tierRequest)return
  if(result.session!==session||!Number.isInteger(result.tier))throw Error()
  liveTier.value={...result,at:Date.now()}
  tierStale.value=false
 }catch{if(v===version&&request===tierRequest){tierStale.value=true;checked=0}}
}
defineExpose({show,recording,liveOpen:()=>panel.value?.open&&!demo.value})
onUnmounted(()=>{recording.value='';close()})
</script>
<template>
 <dialog ref="panel" class="monitor" :class="{blocked:!historyOpen&&blocked}" :aria-label="tr('Live dashboard')" @close="close" @keydown.stop>
  <div class="top">
   <Brand/>
   <ModeSwitch dashboard :recording="!!recording" @planner="panel?.close()" @monitor="historyOpen=false"/>
   <button @click="panel?.close();$emit('map')"><MapPinned/>{{tr('Wereldkaart')}}</button>
   <button :aria-pressed="historyOpen" @click="historyOpen=!historyOpen">{{historyOpen?(demo?tr('Demo-overzicht'):tr('Live overzicht')):tr('Trends')}}</button>
   <button v-if="!historyOpen" :aria-pressed="editing" @click="customize"><PanelsTopLeft/>{{editing?tr('Indelen afronden'):tr('Indelen')}}</button>
   <button :disabled="!!recording" :title="recording?tr('Stop eerst de registratie om een demo te starten'):undefined" :aria-pressed="demo" @click="switchMode">{{demo?tr('Demo stoppen'):tr('Demo')}}</button>
   <span v-if="data">{{data.session}}
    <button v-if="demo" class="tier" @click="openHub()">{{tr('Tier 6 · demo ▾')}}</button>
    <button v-else-if="liveTier&&liveTier.session===data.session" class="tier" @click="openHub()" aria-haspopup="dialog" :title="messageText('Hoogste toegankelijke tier via FRM · {done} van {total} mijlpalen afgerond',{done:liveTier.done,total:liveTier.total})">{{tr('t/m Tier')}} {{liveTier.tier}} {{tierStale?'!':'▾'}}</button>
    <small v-else-if="world.progress.tier>=0&&world.name===data.session" class="tier">{{tr('Tier')}} {{world.progress.tier}} {{tr('· planner')}}</small>
   </span>
   <span v-if="data?.playSeconds!=null" class="playtime" :title="tr('Totale speeltijd van deze wereld')">
    <Clock3 aria-hidden="true"/>{{tr('Speeltijd')}} <b>{{playtime(data.playSeconds)}}</b>
    <em v-if="offline">{{tr('Laatste meting')}}</em><em v-else-if="data.paused">{{tr('Gepauzeerd')}}</em>
   </span>
   <small role="status">{{demo?tr('Demomodus'):offline?(data?tr('Verbinding verbroken · laatste meting'):tr('Niet verbonden')):busy?tr('Ophalen…'):tr('Live')}} {{data?new Date(data.at).toLocaleTimeString(language):''}}</small>
   <button :disabled="busy" :aria-label="tr('Nu vernieuwen')" @click="refresh"><RefreshCw/></button>
   <button :aria-label="tr('Dashboard sluiten')" @click="panel?.close()"><X/></button>
  </div>
  <div v-if="demo" class="demo-info"><strong>DEMO</strong>{{tr('Gesimuleerde productie en trends · Vernieuwt elke 10 seconden · Geen metingen opgeslagen')}}</div>
  <div class="record" v-else-if="historyOpen&&(data||notice)">
   <span>{{world.name}} · {{recording?tr('Trendopslag actief voor ')+recording:tr('Trendopslag uit')}}</span>
   <button v-if="data" :disabled="offline&&!recording" @click="toggleRecord">{{recording?tr('Registratie stoppen'):tr('Metingen opslaan')}}</button>
   <small>{{tr(notice)||tr('Stroom per 10 seconden · Producten per minuut · Ook tijdens het plannen in deze wereld')}}</small>
  </div>
  <div v-if="historyOpen" class="body"><Trends :key="String(demo)" :demo="demo" :world="world.id" :session="data?.session" :updated="demo?data!.at:saved"/></div>
  <div v-else class="stage" :class="{disconnected:blocked}">
  <div v-if="blocked" class="empty" aria-live="polite">
   <Activity/>
   <h2>{{offline?tr('Geen actieve FRM-verbinding'):tr('Sessie ophalen…')}}</h2>
  </div>
  <div class="body" :inert="blocked">
   <div v-if="!blocked&&(offline||!data)" class="preview-note">
    <span>{{data?tr('FRM offline · ')+new Date(data.at).toLocaleString(language):tr('Geen actieve FRM-verbinding')}}</span>
    <code>/frm http start</code>
    <button :disabled="busy" @click="refresh">{{busy?tr('Verbinden…'):tr('Opnieuw verbinden')}}</button>
   </div>
   <div v-if="data?.missing.length" class="alert">{{tr('Ontbrekende gegevens ·')}} {{data.missing.map(label=>tr(label)).join(' · ')}}</div>
   <WidgetBoard v-model="world.widgets" :editing="editing" :status="status" @finish="editing=false">
    <template #made><div class="card kpi"><small><Zap/>{{tr('Opwekking')}}</small><strong class="generation">{{power?fmt(power.made)+' MW':'— MW'}}</strong></div></template>
    <template #used><div class="card kpi"><small>{{tr('Verbruik')}}</small><strong class="consumption">{{power?fmt(power.used)+' MW':'— MW'}}</strong></div></template>
    <template #capacity><div class="card kpi"><small>{{tr('Capaciteit')}}</small><strong>{{power?fmt(power.capacity)+' MW':'— MW'}}</strong></div></template>
    <template #active="{widget,filter}"><div class="card kpi machine-card"><MachineCount @inspect="inspecting=widget" :types="data?.types" :partial="partial" :widget="widget" @filter="filter"/></div></template>
    <template #power><div class="card">
     <h2>{{tr('Stroomnetten')}} <small>{{tr('Laatste 10 minuten · MW')}}</small></h2>
     <div class="legend"><span>{{tr('Opwekking')}}</span><em>{{tr('Verbruik')}}</em><b>{{tr('Capaciteit')}}</b></div>
     <div class="chart">
      <small v-if="power">{{fmt(maximum)}}</small>
      <svg v-if="samples.length>1" viewBox="0 0 800 150" preserveAspectRatio="none" :aria-label="tr('Stroommetingen')">
       <polyline :points="line('capacity')" stroke="#81aafa" stroke-dasharray="6 5"/>
       <polyline :points="line('made')" stroke="var(--mint)"/>
       <polyline :points="line('used')" stroke="var(--amber)"/>
      </svg>
      <span v-else>{{power?tr('Grafiek na de volgende meting'):tr('Geen stroomgegevens')}}</span>
     </div>
     <div class="scroll"><table><thead><tr><th>{{tr('Net')}}</th><th>{{tr('Opwekking')}}</th><th>{{tr('Verbruik')}}</th><th>{{tr('Piekvraag')}}</th><th>{{tr('Capaciteit')}}</th><th>{{tr('Accu')}}</th></tr></thead>
      <tbody><tr v-for="g in data?.grids" :key="g.id" :class="{bad:g.trip||g.used>g.capacity}"><td>#{{g.id}} {{g.trip?tr('· Uitgevallen'):''}}</td><td>{{fmt(g.made)}}</td><td>{{fmt(g.used)}}</td><td>{{fmt(g.peak)}}</td><td>{{fmt(g.capacity)}}</td><td>{{g.battery===null?'—':fmt(g.battery)+'%'}}</td></tr></tbody>
     </table></div>
    </div></template>
    <template #transport><div class="card">
     <h2><TrainFront/>{{tr('Wereld en transport')}}</h2>
     <div v-for="[label,value] in totals" :key="label" class="row"><span>{{tr(label)}}</span><b>{{value??'—'}}</b></div>
    </div></template>
    <template #elevator><div class="card">
     <h2>{{tr('Ruimtelift')}} <small>{{tr('Nog nodig')}}</small></h2>
     <div v-for="item in data?.elevator" :key="item.name" class="row"><span>{{item.name}}</span>{{fmt(item.left)}} / {{fmt(item.total)}}</div>
     <small v-if="!data?.elevator?.length">{{tr('Geen gegevens over faseonderdelen.')}}</small>
    </div></template>
    <template #alerts><div class="card"><h2>{{tr('Storingen')}}</h2>
     <div v-for="warning in warnings" :key="warning" class="row bad">{{warning}}</div>
     <small v-if="!warnings.length">{{data?tr('Geen gemelde storingen.'):tr('Uitgevallen stroomnetten en ontspoorde treinen.')}}</small>
    </div></template>
    <template #stock><div class="card"><h2>{{tr('Grootste voorraden')}}</h2>
     <div v-for="item in stock" :key="item.name" class="row"><span>{{item.name}}</span>{{fmt(item.stock)}}</div>
     <small v-if="!stock.length">{{tr('Hier verschijnen de acht grootste voorraden in containers.')}}</small>
    </div></template>
    <template #idle><div class="card"><h2>{{tr('Stilstaande machines')}}</h2>
     <div v-for="item in idle" :key="item.name" class="row"><span>{{item.name}}</span>{{item.count-item.active}} / {{item.count}}</div>
     <small v-if="!idle.length">{{data?tr('Geen stilstand gemeld.'):tr('Niet-producerende machines per type, inclusief gepauzeerde machines.')}}</small>
    </div></template>
    <template #trends><Trends v-if="panel?.open&&!blocked" :key="String(demo)" :demo="demo" :world="world.id" :session="data?.session" :updated="demo?data!.at:saved"/></template>
    <template #products="{widget,update}"><div class="card">
    <ProductFilter :widget="widget" :data="data" :partial="partial" v-slot="{tab,query,balance,products,types,visible,state,filters}">
    <div class="tools"><Boxes/><button v-for="name in ['Producten','Machines','Opslag']" :key="name" :aria-pressed="name===tab" @click="update({tab:name,query:'',balance:'Alles'})">{{tr(name)}}</button><input :value="query" @input="update({query:($event.target as HTMLInputElement).value})" type="search" :aria-label="tr('Dashboard doorzoeken')" :placeholder="tr('Zoeken…')"></div>
    <template v-if="tab==='Producten'">
    <div class="tools choices" v-if="!partial">
     <button v-for="f in filters" :key="f" :aria-pressed="balance===f" @click="update({balance:f})">{{tr(f)}} <b>{{f==='Alles'?products.length:products.filter(p=>state(p)===f).length}}</b></button>
    </div>
    <small>{{partial?tr('Onvolledige meting. Saldo onbekend.'):tr('Tekorten staan vooraan.')}} {{tr('Verbruik telt alleen ingrediënten van productiemachines mee. Brandstof en transport vallen erbuiten.')}}</small>
    </template>
    <div class="scroll">
    <table v-if="tab==='Machines'"><thead><tr><th>{{tr('Type')}}</th><th>{{tr('Actief')}}</th><th>{{tr('Gepauzeerd')}}</th><th>{{tr('Totaal')}}</th><th>MW</th></tr></thead>
     <tbody><tr v-for="m in types" :key="m.name"><td>{{m.name}}</td><td>{{m.active}}</td><td>{{m.paused}}</td><td>{{m.count}}</td><td>{{fmt(m.power)}}</td></tr></tbody>
    </table>
    <table v-else-if="tab==='Opslag'"><thead><tr><th>{{tr('Product')}}</th><th>{{tr('Voorraad')}}</th></tr></thead>
    <tbody><tr v-for="p in products" :key="p.name"><td>{{p.name}}</td><td>{{fmt(p.stock)}}</td></tr></tbody></table>
    <div v-else class="goods">
     <div v-for="p in visible" :key="p.name" class="good" :class="{short:!partial&&state(p)==='Tekort'}">
      <div class="product"><img :src="icon(p.name)" alt="" @error="($event.target as HTMLImageElement).hidden=true"><strong>{{p.name}}</strong><small>{{tr(transport(p.name).unit)}}</small></div>
      <b :class="{generation:!partial&&state(p)==='Overschot',bad:!partial&&state(p)==='Tekort'}">{{partial?tr('Onbekend'):state(p)==='In balans'?tr('In balans'):tr(state(p))+' '+fmt(Math.abs(p.made-p.used))}}</b>
      <div class="numbers"><span>{{tr('Productie')}} <strong>{{fmt(p.made)}}</strong></span><span>{{tr('Maximum')}} <strong>{{fmt(p.max)}}</strong></span><span>{{tr('Verbruik')}} <strong>{{fmt(p.used)}}</strong></span></div>
      <div class="bar" :title="tr('Productie ten opzichte van maximum')"><i :style="{width:(p.max?Math.min(100,p.made/p.max*100):0)+'%'}"></i></div>
     </div>
    </div>
    <div v-if="!data" class="skeleton"><div v-for="i in 6" :key="i"><i v-for="j in 5" :key="j"></i></div></div>
    <p v-else-if="!(tab==='Machines'?types:tab==='Producten'?visible:products).length">{{tr('Geen gegevens voor deze selectie.')}}</p>
    </div>
    </ProductFilter>
   </div></template>
    <template v-for="[id,title] in extras" :key="id" #[id]>
     <Insight @locate="locate" :kind="id" :title="title" :a="advice" :world="world.id" :saved="saved" @goal="openHub" @map="panel?.close();$emit('map')"/>
    </template>
   </WidgetBoard>
   <small v-if="data&&!offline&&!demo">{{tr('Actieve spelsessie · Nieuwe meting iedere 10 seconden tijdens het bekijken of registreren. Deze metingen wijzigen je plannen niet.')}}</small>
  </div>
  </div>
  <MachineDetails v-if="inspecting" :widget="inspecting" :data="data" :demo="demo" :offline="offline" :partial="partial" @close="inspecting=undefined" @locate="locate"/>
  <HubMilestones v-if="hubOpen&&data" :products="data.products" :missing="data.missing" :initial="initial" :bags="demo?demoBags:liveTier?.bags" :steps="demo?demoSteps:liveTier?.milestones??[]" :session="data.session" :demo="demo" :stale="offline||tierStale" :at="liveTier?.at" @close="hubOpen=false"/>
 </dialog>
</template>

<style scoped>
.tools>svg{color:var(--mint);display:block}
.monitor{max-width:none;max-height:none;width:100vw;height:100dvh;background:#0d141e;border:none;padding:0;color:inherit;font-weight:400;text-align:left;white-space:normal}
.top,.tools,.row,.legend,.kpi small{display:flex;align-items:center;gap:12px}
.record{display:flex;align-items:center;gap:12px;flex-wrap:wrap;width:min(94%,1560px);margin:18px auto;color:var(--mint)}
.top .brand{flex:none}
.top [aria-pressed=true]{border-color:var(--amber)}
.top{min-height:68px;padding:8px 20px 8px 0;gap:9px;background:#151f2c;position:sticky;top:0;z-index:2;flex-wrap:wrap}
.top small,.tools input{margin-left:auto}
.top small,.legend span,.row b{color:var(--mint)}
.top span{overflow-wrap:anywhere}
.playtime{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:#acc3d4}
.playtime svg{width:15px;height:15px;color:var(--amber)}
.playtime b{font-variant-numeric:tabular-nums;color:#e6edf7}
.playtime em{font-style:normal;color:var(--amber)}
h1{font-size:20px;margin:0}
.monitor.blocked[open]{display:flex;flex-direction:column}
.blocked>.top,.blocked>.record{flex:none}
.stage.disconnected{flex:1;min-height:0;position:relative;display:grid;overflow:auto;isolation:isolate;padding:16px}
.disconnected .body{position:absolute;inset:0;height:100%;margin:0 auto;padding:24px 0;align-content:start;overflow:hidden;filter:blur(3px);opacity:.55;pointer-events:none;z-index:-1}
.skeleton div{display:grid;grid-template-columns:repeat(5,1fr);padding:14px 10px;border-top:1px solid var(--line)}
.skeleton i{justify-self:end;width:24%;height:10px;border-radius:4px;background:#425469}
.skeleton i:first-child{width:53%;justify-self:start}
.empty{width:min(100%,470px);margin:auto;padding:clamp(20px,3vw,32px);background:#151f2c;border:1px solid #39485c;border-radius:16px;line-height:1.6;box-shadow:0 20px 70px #0009}
.empty h2{font-size:21px;line-height:1.3}
.empty summary{cursor:pointer;color:var(--mint)}.empty details{margin-bottom:14px;overflow-wrap:anywhere}.empty code{white-space:normal}
.empty p{color:#bdcada}
.empty button{width:100%;justify-content:center;min-height:42px}
.empty button:disabled{opacity:.7}
.empty>svg{width:38px;height:38px;color:var(--amber);margin:0 0 16px}
.empty code{display:block;background:#0b121c;border:1px solid #2c3949;border-radius:8px;margin:16px 0 22px;padding:10px 13px;color:var(--mint);user-select:all}
.body{width:94%;margin:24px auto;display:grid;gap:18px;grid-template-columns:100%}
.card{flex:1;background:#151f2c;border:1px solid #2c3949;border-radius:14px;padding:20px;min-width:0}
.machine-card{position:relative}
.kpi strong{display:block;font-size:clamp(18px,2vw,30px);margin-top:8px;font-variant-numeric:tabular-nums}
.generation{color:var(--mint)}.consumption{color:var(--amber)}
.row{justify-content:space-between;border-top:1px solid var(--line);padding:9px 0}
.legend{font-size:12px}.legend b{color:#81aafa}
.chart{position:relative;display:grid;place-items:center;height:156px;margin:12px 0 12px 42px;background:repeating-linear-gradient(#304050 0 1px,transparent 1px 38px);color:#92a7bd}
.chart svg{width:100%;height:100%;fill:none;stroke-width:2.5}
.chart small{position:absolute;right:101%;top:0}
.scroll{overflow:auto;max-height:42vh}
table{width:100%;border-collapse:collapse;white-space:nowrap;font-variant-numeric:tabular-nums}
td,th{padding:10px;text-align:right;border-bottom:1px solid var(--line)}
th{color:#a7bacd;position:sticky;top:0;background:#151f2c}
td:first-child,th:first-child{text-align:left}
td small{display:inline}
.tools{flex-wrap:wrap;margin-bottom:12px}
.tools [aria-pressed=true]{border-color:var(--amber);color:var(--amber)}
.bad,.alert{color:#ff998b}.alert{padding:12px;background:#351f27;border-radius:9px}
.lift{margin-top:20px}

@media(max-width:900px){.tools input{margin-left:0}}
.preview-actions,.preview-note{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.preview-actions{margin-top:10px}
.preview-actions button{flex:1;white-space:nowrap;font-size:13px}
.preview-note{justify-content:space-between;color:var(--amber);padding:10px 14px;background:#28251f;border:1px solid #625035;border-radius:10px}
@container(max-width:440px){.card h2{flex-wrap:wrap}.card .tools{gap:4px}.tools button{padding:7px}.tools input{margin-left:0;width:100%}.card .legend{flex-wrap:wrap}.kpi strong{font-size:21px}}
@media(max-width:470px){.preview-actions button{flex-basis:100%}}
.top .tier{display:inline-flex;vertical-align:middle;margin-left:7px;padding:3px 8px;border:1px solid #40505e;border-radius:6px;color:#acc3d4;font-size:12px;white-space:nowrap}
.demo-info{display:flex;align-items:center;gap:12px;width:94%;margin:16px auto 0;color:#cbd9ea;font-size:13px}
.demo-info strong{color:var(--amber);border:1px solid #a87a3f;padding:5px 10px;border-radius:6px;letter-spacing:1px;background:#30261c}
.try-demo{margin-top:10px;color:var(--mint);border-color:#397568;background:#183331;white-space:normal}
.top button:disabled{opacity:.55}

.goods{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,390px),1fr));gap:10px;padding:12px 6px 6px 0}
.good{background:#101925;border:1px solid #2e4052;border-radius:10px;padding:13px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;font-variant-numeric:tabular-nums}
.short{border-color:#754949;background:#241e27}.good>b{margin-left:auto;font-size:13px}
.product,.numbers{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.product img{width:26px;height:26px;object-fit:contain}
.numbers{width:100%;justify-content:space-between;font-size:12px;color:#a6bace}.numbers strong{color:#e1e9f5;font-size:14px}
.bar{width:100%;background:#324255;height:4px;border-radius:5px;overflow:hidden}.bar i{display:block;height:100%;background:#75b9ff}
.choices button{padding:5px 9px;font-size:13px}.choices b{font-variant-numeric:tabular-nums}.tools input{margin-left:4px}
.scroll table{max-width:1050px}
</style>
