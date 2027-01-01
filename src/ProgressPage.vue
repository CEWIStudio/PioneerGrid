<script setup lang="ts">
import {tr,language} from "./i18n"
import {computed,ref} from 'vue'
import {Check,Milestone,BookOpen,TriangleAlert} from '@lucide/vue'
import ImportProgress from './ImportProgress.vue'
import {research,groups,isEvent,fromResearch} from './unlocks'
import {recipes} from './model'
import {selected,tiers,through} from './progress'
import type {Progress} from './account'

const props=defineProps<{progress:Progress,world:string,factory:string,missing:string[],count:number,total:number,status:string}>()
defineEmits<{close:[]}>()
const p=computed(()=>props.progress)
const done=computed(()=>new Set(selected(p.value)))
const free=computed(()=>p.value.tier<0)
const current=ref(Math.min(9,p.value.tier+1))
const search=ref('')
const tab=ref('HUB')
const group=ref(groups[0])
const studies=computed(()=>new Set(p.value.research))
const eventItems=research.filter(isEvent)
const mam=research.filter(s=>!isEvent(s))
const list=computed(()=>tab.value==='MAM'?mam.filter(s=>s.group===group.value):eventItems)
const amount=(items:typeof research)=>items.filter(s=>studies.value.has(s.id)).length
function mark(ids:string[],checked:boolean){
 const values=new Set(studies.value)
 for(const id of ids)checked?values.add(id):values.delete(id)
 p.value.research=[...values]
 if(free.value)apply(done.value)
}
const alts=recipes.filter(r=>r.alt&&!fromResearch(r.name)).sort((a,b)=>a.name.localeCompare(b.name))
const results=computed(()=>alts.filter(r=>(r.name+' '+r.machine).toLowerCase().includes(search.value.trim().toLowerCase())))
const completed=(i:number)=>tiers[i].filter(s=>done.value.has(s.id)).length
const preset=computed(()=>free.value?-1:done.value.size===0?-3:through(p.value.tier).every(id=>done.value.has(id))&&through(p.value.tier).length===done.value.size?p.value.tier:-2)
function apply(ids:Set<string>){
 const firstIncomplete=tiers.findIndex(group=>group.some(s=>!ids.has(s.id)))
 p.value.milestones=[...ids]
 p.value.tier=firstIncomplete===-1?9:Math.max(0,firstIncomplete-1)
}
function choose(event:Event){
 const tier=Number((event.target as HTMLSelectElement).value)
 if(tier===-1){
  p.value.milestones=[...done.value]
  p.value.tier=-1
 }else{
  apply(new Set(through(tier)))
  current.value=Math.max(0,Math.min(9,tier+1))
 }
}
function toggle(ids:string[],checked:boolean){
 const next=new Set(done.value)
 for(const id of ids)checked?next.add(id):next.delete(id)
 apply(next)
}
</script>
<template>
 <div class="journey">
  <div class="bar">
   <Milestone/><h1>{{tr('Voortgang')}}</h1><span>{{world}}</span>
   <small role="status">{{tr(status)}}</small><button class="accent" @click="$emit('close')"><Check/>{{tr('Klaar')}}</button>
  </div>
  <div class="wrap">
   <div class="overview">
    <div><small>{{tr('HUB-MIJLPALEN')}}</small><strong>{{done.size}} / {{tiers.flat().length}}</strong>
    <progress :value="done.size" :max="tiers.flat().length"/></div>
    <div><small>{{tr('BESCHIKBAAR')}}</small><strong>{{count}} / {{total}}</strong> {{tr('recepten en machines')}}</div>
    <label>{{tr('Snelle instelling')}}
     <select :value="preset" :aria-label="tr('Hoogste afgeronde tier')" @change="choose">
      <option value="-1">{{tr('Alles tonen · vrij plannen')}}</option>
      <option value="-3">{{tr('Geen mijlpalen voltooid')}}</option>
      <option disabled value="-2">{{tr('Eigen selectie')}}</option>
      <option v-for="i in 10" :key="i" :value="i-1">{{tr('Alles t/m Tier')}} {{i-1}}</option>
     </select>
    </label>
   </div>
   <div class="note" v-if="free">{{tr('Vrij plannen staat aan. Vink een mijlpaal of onderzoek aan om de selectie voor deze wereld te gebruiken.')}}
    <button v-if="done.size" @click="apply(done)">{{tr('Selectie hervatten')}}</button>
   </div>
   <div v-else class="note">{{tr('Je keuzes gelden voor alle fabrieken in deze wereld. Wijzigingen worden automatisch opgeslagen.')}}
    <button @click="p.tier=-1">{{tr('Vrij plannen')}}</button>
   </div>
   <div class="tabs">
    <button v-for="name in ['HUB','MAM','Evenementen','Import en live']" :key="name" :aria-pressed="tab===name" @click="tab=name">{{tr(name)}}
     <small v-if="name==='MAM'">{{amount(mam)}} / {{mam.length}}</small>
     <small v-if="name==='Evenementen'">{{amount(eventItems)}} / {{eventItems.length}}</small>
    </button>
   </div>
   <ImportProgress v-if="tab==='Import en live'" :progress="p" :world="world"/>
   <div v-else class="grid" :class="{studying:tab!=='HUB'}">
    <template v-if="tab==='HUB'">
    <nav :aria-label="tr('Tiers')">
     <button v-for="(group,i) in tiers" :key="i" :aria-pressed="current===i" @click="current=i">
      {{tr('Tier')}} {{i}} <Check v-if="completed(i)===group.length"/><small>{{completed(i)}} / {{group.length}}</small>
     </button>
    </nav>
    <div class="milestones">
     <h2>{{tr('Tier')}} {{current}}<button @click="toggle(tiers[current].map(s=>s.id),completed(current)!==tiers[current].length)">{{completed(current)===tiers[current].length?tr('Selectie wissen'):tr('Hele tier aanvinken')}}</button></h2>
     <label v-for="s in tiers[current]" :key="s.id" class="step" :class="{done:done.has(s.id)}">
      <input type="checkbox" :aria-label="s.name" :checked="done.has(s.id)" @change="toggle([s.id],!done.has(s.id))">
      <span><strong>{{s.name}}</strong>
       <small>{{s.unlocks.join(' · ')}}</small>
       <span class="cost"><span v-for="c in s.costs" :key="c.name">{{c.count.toLocaleString(language)}} × {{c.name}}</span></span>
      </span>
     </label>
    </div>
    </template>
    <template v-else>
     <nav :aria-label="tr('Onderzoekstakken')">
      <button v-for="branch in tab==='MAM'?groups:['FICSMAS']" :key="branch" :aria-pressed="tab!=='MAM'||group===branch" @click="group=branch">
       {{branch}} <small>{{amount(research.filter(s=>s.group===branch))}} / {{research.filter(s=>s.group===branch).length}}</small>
      </button>
     </nav>
     <div>
      <h2>{{tab==='MAM'?group:'FICSMAS'}}<button @click="mark(list.map(s=>s.id),amount(list)!==list.length)">{{amount(list)===list.length?tr('Selectie wissen'):tr('Alles aanvinken')}}</button></h2>
      <small v-if="tab==='Evenementen'">{{tr('Houd hier je vrijgaven bij. De kalender en geschenken in de spelwereld worden niet gesimuleerd.')}}</small>
      <label v-for="s in list" :key="s.id" class="step" :class="{done:studies.has(s.id)}">
       <input type="checkbox" :aria-label="s.name" :checked="studies.has(s.id)" @change="mark([s.id],!studies.has(s.id))">
       <span><strong>{{s.name}}</strong>
        <small v-if="s.unlocks.length">{{s.unlocks.join(' · ')}}</small>
        <span class="cost"><span v-for="c in s.costs" :key="c.name">{{c.count.toLocaleString(language)}} × {{c.name}}</span></span>
       </span>
      </label>
     </div>
    </template>
    <div class="extra">
     <details v-if="missing.length" class="warning"><summary><TriangleAlert/> {{missing.length}} {{tr('nog niet vrij in')}} {{factory}}</summary><small v-for="item in missing" :key="item">{{item}}</small></details>
     <h2><BookOpen/>{{tr('Alternatieve recepten')}} <small>{{p.alts.length}} / {{alts.length}}</small></h2>
     <small>{{tr('Compacted Coal en Polyester Fabric vind je bij MAM. In vrij plannen zijn alle alternatieven beschikbaar.')}}</small>
     <input type="search" v-model="search" :placeholder="tr('Zoek een alternatief')" :aria-label="tr('Zoek een alternatief')">
     <div class="alt-list">
      <label v-for="r in results" :key="r.name"><input type="checkbox" v-model="p.alts" :value="r.name">{{r.name}}<small>T{{r.tier}}</small></label>
      <small v-if="!results.length">{{tr('Geen resultaten')}}</small>
     </div>
    </div>
   </div>
  </div>
 </div>
</template>
<style scoped>
:global(dialog.progress-panel){padding:0;border:0;width:100vw;height:100dvh;max-height:none;max-width:none;background:#0d141e;color:inherit}
.bar,.overview,.note,.step,.alt-list label,.cost{display:flex;align-items:center;gap:12px}
.bar{padding:14px 3%;background:#151f2c;position:sticky;top:0;border-bottom:1px solid var(--line);z-index:1}
.bar svg:first-child:not(button svg){color:var(--amber)}
.bar span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#a6bad1}
.bar small{margin-left:auto;color:var(--mint)}
h1{font-size:20px;margin:0}
.wrap{width:min(94%,1460px);margin:28px auto}
.overview,.extra{border:1px solid #2c3949;border-radius:14px;background:#151f2c;padding:22px}
.overview{justify-content:space-between;flex-wrap:wrap;gap:20px;background:linear-gradient(115deg,#203145,#141e2b)}
.overview strong{display:block;font-size:26px;margin:5px 0}
.overview small{color:var(--amber);font-weight:600;letter-spacing:1.5px}
progress{accent-color:var(--mint);width:190px;height:9px}
.note{justify-content:space-between;margin:16px 0 22px;color:#b1c2d5;flex-wrap:wrap}
.grid{display:grid;grid-template-columns:160px minmax(0,1fr) minmax(320px,30%);gap:24px;align-items:start}
nav{display:grid;gap:6px}
nav button{padding:12px;border-color:transparent;background:#141e2a;white-space:nowrap}
nav small,.alt-list small,.extra h2 small{margin-left:auto}
nav svg{color:var(--mint)}
nav [aria-pressed=true]{border-color:var(--amber);color:var(--amber);background:#302820}
h2 button,.note button{font-size:13px;font-weight:500;white-space:nowrap}
.step{align-items:flex-start;margin:10px 0;padding:17px;background:#172231;border:1px solid #324154;border-radius:12px;cursor:pointer}
.step.done{background:#122b30;border-color:#337469}
.step:hover{border-color:var(--amber)}
.step strong{font-size:16px}
.step small{margin:6px 0 10px;color:#becde0;font-size:13px}
.cost{flex-wrap:wrap;gap:6px}
.cost span{padding:4px 7px;background:#0c1521;border-radius:5px;font-size:12px;color:#e3eaf3}
input[type=checkbox]{flex:none;width:17px;height:17px;margin:2px 0;accent-color:var(--mint)}
.extra h2{justify-content:flex-start;font-size:15px}
.extra h2 small{white-space:nowrap}
.extra input[type=search]{width:100%;margin:12px 0;background:#0e1722}
.alt-list{max-height:max(300px,48dvh);overflow:auto;scrollbar-width:thin}
.alt-list label{padding:10px 4px;cursor:pointer;border-bottom:1px solid var(--line)}
.alt-list label:hover{background:#233247}
.warning{margin-bottom:20px;overflow-wrap:anywhere;color:var(--amber)}
summary{cursor:pointer}
.tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}
.tabs button[aria-pressed=true]{background:var(--amber);color:#111b26;font-weight:600}
.tabs button[aria-pressed=true] small{color:#2c3540}
.step .cost{margin-top:7px}
@media(min-width:981px){.grid.studying{grid-template-columns:215px minmax(0,1fr) minmax(320px,30%)}}
@media(max-width:980px){.grid{grid-template-columns:1fr}nav{display:flex;overflow:auto}nav button{flex:none}.bar span{display:none}.overview{padding:14px}.bar{gap:6px}.wrap{margin:14px auto}}
</style>
