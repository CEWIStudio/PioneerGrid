<script setup lang="ts">
import {tr,language} from "./i18n"
import type {Line3D} from './factoryScene'
import {Box} from '@lucide/vue'
import {defineAsyncComponent,computed,ref,shallowRef,onMounted,onUnmounted,watch} from 'vue'
import {TrainFront,Truck,X,LocateFixed,Radio,UserRound,Factory,Package,Pickaxe,Zap} from '@lucide/vue'
import {includesMachine,minerGroup,type MachineTarget} from './machines'
import {api,type World} from './account'
import {fmt,transport} from './model'
type Point={x:number,y:number}
type Mode='train'|'truck'|'player'
type Building='factory'|'extractor'|'generator'|'storage'
type Stock={items:{name:string,amount:number}[],missing:boolean}
type Rate={name:string,rate:number|null}
const FactoryView=defineAsyncComponent(()=>import('./FactoryView.vue'))
const sceneOpen=ref(false)
type Site=Point&{rotation?:number,id:string,name:string,z:number|null,mode:Building,recipe?:string,state?:string,reason?:string,detail?:string,power?:number|null,capacity?:number|null,made?:Rate[],used?:Rate[],input?:Stock,output?:Stock,cargo?:Stock}
type Sites={scene?:import('./liveScene').LiveFrame,lines?:Line3D[],incomplete?:boolean,offlineAt?:number,session:string,sites:Site[],missing:Building[]}
const icons={train:TrainFront,truck:Truck,player:UserRound,storage:Package,factory:Factory,extractor:Pickaxe,generator:Zap}
const labels={train:'Trein',truck:'Vrachtwagen',player:'Speler',factory:'Productie',extractor:'Winning',generator:'Generator',storage:'Opslag'}
type Vehicle=Point&{id:string,name:string,mode:Mode,next:string,stops:string[],speed:number|null,state:string,
 cargo:{items:{name:string,amount:number}[],missing:boolean}}
type Frame={offlineAt?:number,matching?:boolean,vehicles:Vehicle[],session:string,missing:Mode[]}
const props=defineProps<{target?:MachineTarget,world:World,discovered:(p:Point)=>boolean,scale:number,width:number,height:number,sx:(x:number)=>number,sy:(y:number)=>number,placing:boolean}>()
const emit=defineEmits<{located:[],arrival:[p?:Point],inspect:[p:Point],center:[p:Point],select:[]}>()
const enabled=ref(true),trains=ref(true),trucks=ref(true),offline=ref(false)
const frame=shallowRef<Frame>(),position=shallowRef(new Map<string,Point>())
const sites=shallowRef<Sites>(),players=ref(true),machines=ref(true),stores=ref(true)
const siteId=ref(''),nearby=ref<string[]>([]),siteError=ref(false)
const buildings=computed(()=>sites.value&&(sites.value.session===frame.value?.session||offline.value&&!frame.value?.session)?sites.value.sites.filter(props.discovered):[])
const machineType=ref(''),machineStatus=ref('')
const legend=[
 {name:'Actief',symbol:'▶',color:'#60e5b3'},
 {name:'Inactief',symbol:'■',color:'#ff827b'},
 {name:'Gepauzeerd',symbol:'Ⅱ',color:'#ffc064'},
 {name:'Status onbekend',symbol:'?',color:'#b8c5d6'}
]
const storage={name:'Opslag',symbol:'◇',color:'#c4a4ff'}
function marker(s:Site){
 return s.mode==='storage'?storage:legend.find(l=>l.name===s.state)??legend[3]!
}
const allMachines=computed(()=>buildings.value.filter(s=>s.mode!=='storage'))
const types=computed(()=>[...new Set(allMachines.value.map(s=>s.name))].sort((a,b)=>a.localeCompare(b)))
watch(types,list=>{
 if(sites.value&&frame.value&&machineType.value!==minerGroup&&!list.includes(machineType.value))machineType.value=''
})
const typed=computed(()=>allMachines.value.filter(s=>includesMachine(s.name,machineType.value)))
const counts=computed(()=>legend.map(l=>({...l,count:typed.value.filter(s=>marker(s)===l).length})))
const matched=computed(()=>typed.value.filter(s=>{
 const state=marker(s).name
 if(machineStatus.value==='Stilstaand')return state==='Inactief'||state==='Gepauzeerd'
 return !machineStatus.value||state===machineStatus.value
}))
const shown=computed(()=>[...machines.value?matched.value:[],...stores.value?buildings.value.filter(s=>s.mode==='storage'):[]])
function pinInfo(group:Site[]){
 const v=group.find(s=>s.id===siteId.value)??group.find(s=>s.state==='Inactief')??group[0]!
 const statuses=new Map<ReturnType<typeof marker>,number>()
 for(const s of group){
  const key=marker(s)
  statuses.set(key,(statuses.get(key)??0)+1)
 }
 const title=group.length===1?[v.name,tr(marker(v).name),v.state==='Inactief'?tr(v.reason):''].filter(Boolean).join(' · ')
  :[...statuses].map(([l,n])=>n+' '+tr(l.name)).join(' · ')
 return {v,group,badges:[...statuses.keys()],title:(sites.value?.offlineAt?tr('Laatste meting')+' · ':'')+title}
}
const current=computed(()=>shown.value.find(v=>v.id===siteId.value))
const neighbors=computed(()=>shown.value.filter(v=>nearby.value.includes(v.id)))
const pins=computed(()=>{
 const cells=new Map<string,Site[]>()
 for(const v of shown.value){
  const x=props.sx(v.x),y=props.sy(v.y)
  if(x< -20||x>props.width+20||y< -20||y>props.height+20)continue
  const k=Math.round(v.x*props.scale/32)+','+Math.round(v.y*props.scale/32)
  if(!cells.has(k))cells.set(k,[])
  cells.get(k)!.push(v)
 }
 return [...cells.values()].map(pinInfo)
})
function inspect(v:Site,group:Site[]){
 clear()
 siteId.value=v.id
 nearby.value=group.map(s=>s.id)
 emit('select')
 if(group.length>1)emit('inspect',v)
}
watch([shown,()=>props.target],([list,target])=>{
 if(siteId.value&&!current.value)clear()
 if(!target||target.session!==sites.value?.session)return
 const match=list.find(v=>v.id===target.id)
 if(!match)return
 inspect(match,pins.value.find(pin=>pin.group.includes(match))?.group??[match])
 emit('center',match)
 emit('located')
})
function stocks(v:Site){
 return [{name:'Inhoud',data:v.cargo},{name:'Invoerbuffer',data:v.input},{name:'Uitvoerbuffer',data:v.output}].filter(s=>s.data&&!s.data.missing)
}
let siteTimer=0,siteVersion=0
async function refreshSites(){
 const ticket=++siteVersion
 clearTimeout(siteTimer)
 if(!enabled.value||document.hidden)return
 try{
  const result:Sites=await api(sceneOpen.value?'sites?geometry=1':'sites',undefined,'GET',props.world)
  if(ticket!==siteVersion)return
  sites.value=result
  siteError.value=false
 }catch{
  if(ticket!==siteVersion)return
  const cached=await api('last?feed=sites',undefined,'GET',props.world).catch(()=>null)
  if(ticket!==siteVersion)return
  sites.value=cached?.sites?cached:undefined
  siteError.value=true
 }
 siteTimer=window.setTimeout(refreshSites,10000)
}
const selected=ref('')
const known=computed(()=>frame.value?.vehicles.filter(v=>v.mode==='player'||props.discovered(v)))
const visible=computed(()=>known.value?.filter(v=>v.mode==='train'?trains.value:v.mode==='player'?players.value:trucks.value)??[])
const active=computed(()=>visible.value.find(v=>v.id===selected.value))
const label=(v:Vehicle)=>labels[v.mode]
const point=(v:Vehicle)=>position.value.get(v.id)??v
const count=(mode:Mode)=>known.value?.filter(v=>v.mode===mode).length??0
const status=computed(()=>{
 if(!enabled.value)return 'Uit'
 if(offline.value)return 'FRM offline'
 if(!frame.value)return 'Verbinden…'
 return 'Live'
})
let timer=0,animation=0,version=0,last=0
function clear(){selected.value='';siteId.value='';nearby.value=[]}
defineExpose({clear})
function pick(id:string,center=false){
 clear()
 selected.value=id
 if(active.value){
  emit('select')
  if(center)emit('center',point(active.value))
 }
}
function draw(next:Frame){
 cancelAnimationFrame(animation)
 const now=performance.now()
 const duration=Math.min(2500,now-last)
 const old=frame.value?.session===next.session&&now-last<6000?position.value:new Map<string,Point>()
 const start=next.vehicles.map(v=>{
  const p=old.get(v.id)
  return p&&Math.hypot(v.x-p.x,v.y-p.y)<30000?p:v
 })
 const moving=start.some((p,i)=>p.x!==next.vehicles[i]!.x||p.y!==next.vehicles[i]!.y)
 if(frame.value?.session!==next.session)clear()
 frame.value=next
 if(selected.value&&!active.value)clear()
 last=now
 function move(t:number){
  const k=Math.min(1,Math.max(0,(t-now)/Math.max(1,duration)))
  const points=new Map<string,Point>()
  next.vehicles.forEach((v,i)=>{
   const a=start[i]!
   points.set(v.id,{x:a.x+(v.x-a.x)*k,y:a.y+(v.y-a.y)*k})
  })
  position.value=points
  if(k<1&&moving)animation=requestAnimationFrame(move)
 }
 move(now)
}
async function refresh(){
 const ticket=++version
 clearTimeout(timer)
 if(!enabled.value||document.hidden)return
 try{
  const snapshot:Frame=await api('fleet',undefined,'GET',props.world)
  if(ticket!==version)return
  if(snapshot.matching===false)throw Error()
  offline.value=false
  if(!frame.value||frame.value.offlineAt)emit('arrival',snapshot.vehicles.find(v=>v.mode==='player'))
  draw(snapshot)
 }catch{
  if(ticket!==version)return
  cancelAnimationFrame(animation)
  offline.value=true
  const cached=await api('last?feed=fleet',undefined,'GET',props.world).catch(()=>null)
  if(ticket!==version)return
  if(cached?.vehicles){
   if(!frame.value)emit('arrival',cached.vehicles[0])
   draw(cached)
  }else if(!frame.value){
   frame.value={session:sites.value?.session??'',vehicles:[],missing:[]}
  }
 }
 if(ticket===version)timer=window.setTimeout(refresh,offline.value?10000:2000)
}
function reset(){
 ++version
 ++siteVersion
 clearTimeout(siteTimer)
 sites.value=undefined
 void refreshSites()
 clearTimeout(timer)
 cancelAnimationFrame(animation)
 frame.value=undefined
 offline.value=false
 clear()
 if(enabled.value&&!document.hidden)void refresh()
}
watch(enabled,reset)
watch(sceneOpen,()=>{if(enabled.value)void refreshSites()})
watch(()=>props.placing,clear)
watch([trains,trucks,players,machines,stores],()=>{if(!active.value&&!current.value)clear()})
onMounted(()=>{document.addEventListener('visibilitychange',reset);reset()})
onUnmounted(()=>{document.removeEventListener('visibilitychange',reset);siteVersion++;clearTimeout(siteTimer);version++;clearTimeout(timer);cancelAnimationFrame(animation)})
</script>
<template>
 <div class="last-site" :class="{segment:target?.segment}" v-if="target&&discovered(target.position)" :style="{left:sx(target.position.x)+'px',top:sy(target.position.y)+'px'}" @pointerdown.stop>
  <Factory v-if="!target.segment"/>{{target.name}} · {{tr('Laatste meting')}}<button @click="emit('located')" :aria-label="tr('Sluiten')"><X/></button>
 </div>
 <button v-for="{v,group,title,badges} in pins" :key="v.id" class="vehicle-pin building" :class="[v.mode,{picked:siteId===v.id,cached:sites?.offlineAt}]" :disabled="placing"
  :style="{left:sx(v.x)+'px',top:sy(v.y)+'px','--hue':marker(v).color}" :title="title" :aria-label="title"
  @pointerdown.stop @click.stop="inspect(v,group)">
  <b v-if="group.length>1">{{group.length}}</b><component v-else :is="icons[v.mode]"/>
  <span v-if="v.mode!=='storage'||badges.length>1" class="badges" aria-hidden="true"><i v-for="l in badges" :key="l.name" :style="{color:l.color}">{{l.symbol}}</i></span>
 </button>
 <button v-for="v in visible" :key="v.id" class="vehicle-pin" :class="[v.mode,{picked:selected===v.id}]" :disabled="placing"
 :style="{left:sx(point(v).x)+'px',top:sy(point(v).y)+'px'}" :title="label(v)+' · '+v.name+(v.next?' → '+v.next:'')"
 @pointerdown.stop @click.stop="pick(v.id)">
 <component :is="icons[v.mode]"/>
 </button>
 <div v-if="!placing" class="fleet" @pointerdown.stop @wheel.stop>
  <button class="view3d" @click="sceneOpen=true"><Box/>{{tr('Fabriek in 3D')}}</button>
  <FactoryView v-if="sceneOpen" :sites="shown" :all-sites="sites?.sites" :frame="sites?.session===frame?.session?sites?.scene:undefined" :lines="sites?.lines" :incomplete="sites?.incomplete" :offline="sites?.offlineAt" :session="sites?.session" :initial="siteId" :discovered="discovered" @close="sceneOpen=false"/>
  <div class="switches">
   <button :aria-pressed="enabled" :aria-label="tr('Live voertuigen')" @click="enabled=!enabled"><Radio/>{{tr(status)}}</button>
   <template v-if="enabled&&frame">
    <button class="train" :title="tr('Treinen')" :aria-label="tr('Treinen')" :aria-pressed="trains" @click="trains=!trains"><TrainFront/>{{count('train')}}</button>
    <button class="truck" :title="tr('Vrachtwagens')" :aria-label="tr('Vrachtwagens')" :aria-pressed="trucks" @click="trucks=!trucks"><Truck/>{{count('truck')}}</button>
    <button class="player" :aria-label="tr('Spelers')" :title="tr('Spelers')" :aria-pressed="players" @click="players=!players"><UserRound/>{{count('player')}}</button>
    <button class="factory" :aria-label="tr('Machines')" :title="tr('Machines')" :aria-pressed="machines" @click="machines=!machines"><Factory/>{{matched.length}}</button>
    <button class="storage" :aria-label="tr('Opslag')" :title="tr('Opslag')" :aria-pressed="stores" @click="stores=!stores"><Package/>{{buildings.filter(v=>v.mode==='storage').length}}</button>
   </template>
  </div>
  <section v-if="enabled&&frame&&machines&&sites" class="filters">
   <div class="heading"><strong>{{tr('Machines')}} · {{matched.length}} / {{allMachines.length}}</strong>
    <button v-if="machineType||machineStatus" @click="machineType='';machineStatus=''">{{tr('Filters wissen')}}</button>
   </div>
   <select v-model="machineType" :aria-label="tr('Machinetype')">
    <option value="">{{tr('Alle machines')}}</option>
    <option :value="minerGroup">{{tr('Alle miners')}}</option>
    <option v-for="name in types" :key="name" :value="name">{{name}}</option>
   </select>
   <select v-model="machineStatus" :aria-label="tr('Status')">
    <option value="">{{tr('Alle statussen')}}</option>
    <option value="Stilstaand">{{tr('Stilstaand')}} · {{tr('Inclusief pauze')}}</option>
    <option v-for="l in legend" :key="l.name" :value="l.name">{{tr(l.name==='Inactief'?'Inactief zonder pauze':l.name)}}</option>
   </select>
   <div class="legend">
    <button v-for="l in counts" :key="l.name" :aria-pressed="machineStatus===l.name||machineStatus==='Stilstaand'&&['Inactief','Gepauzeerd'].includes(l.name)"
     @click="machineStatus=machineStatus===l.name?'':l.name" :style="{'--hue':l.color}">
     <i>{{l.symbol}}</i>{{tr(l.name==='Status onbekend'?'Onbekend':l.name)}}<strong>{{l.count}}</strong>
    </button>
   </div>
   <small v-if="!matched.length">{{tr('Geen gegevens voor deze selectie.')}}</small>
   <small v-if="sites.offlineAt">{{tr('Laatste meting')}} · {{new Date(sites.offlineAt).toLocaleString(language)}}</small>
  </section>
  <small v-if="frame">FRM · {{frame.session}}</small>
  <small v-if="frame?.offlineAt">{{tr('Laatst bekende positie ·')}} {{new Date(frame.offlineAt).toLocaleString(language)}}</small>
  <small v-if="sites?.offlineAt&&!machines">{{tr('Gebouwen ·')}} {{new Date(sites.offlineAt).toLocaleString(language)}}</small>
  <small v-else-if="siteError&&!sites">{{tr('Gebouwgegevens ontbreken')}}</small>
  <small v-if="frame&&(frame.missing.length||sites?.missing.length)">{{tr('Geen gegevens voor')}} {{[...frame.missing,...(sites?.missing??[])].map(m=>tr(labels[m])).join(', ')}}</small>
  <button class="locate" v-for="p in visible.filter(v=>v.mode==='player')" :key="p.id" @click="pick(p.id);emit('inspect',p)"><LocateFixed/>{{p.name}}</button>
  <select v-if="visible.some(v=>v.mode!=='player')" :aria-label="tr('Voertuig opzoeken')" :value="selected" @change="pick(($event.target as HTMLSelectElement).value,true)">
   <option value="">{{tr('Voertuig opzoeken…')}}</option>
   <option v-for="v in visible.filter(v=>v.mode!=='player')" :key="v.id" :value="v.id">{{v.name}} · {{v.id.split('-').slice(1).join('-').slice(-6)}} → {{v.next||tr('Onbekend')}}</option>
  </select>
  <div v-if="active" class="info">
   <div class="heading"><b>{{active.name}}</b><button :title="tr('Centreren')" :aria-label="tr('Voertuig centreren')" @click="emit('center',point(active))"><LocateFixed/></button><button :aria-label="tr('Voertuig sluiten')" @click="clear"><X/></button></div>
   <template v-if="active.mode!=='player'">
   <small>{{tr(label(active))}} · {{active.id.split('-').slice(1).join('-').slice(-6)}} · {{tr(active.state)}} {{active.speed===null?'':' · '+fmt(active.speed)+tr(' km/u')}}</small>
   <div class="destination">{{tr('Volgende halte')}} <strong>{{active.next||tr('Onbekend')}}</strong></div>
   <small v-if="active.stops.length">{{active.stops.join(' → ')}}</small>
   </template>
   <small v-else>X {{fmt(active.x/100)}} m · Y {{fmt(active.y/100)}} m</small>
   <h3>{{active.mode==='player'?tr('Inventaris'):tr('Lading')}}</h3>
   <div class="cargo" v-for="item in active.cargo.items" :key="item.name">{{item.name}}<b>{{fmt(item.amount)}}</b></div>
   <small v-if="active.cargo.missing">{{active.cargo.items.length?tr('Lading deels onbekend'):tr('Lading onbekend')}}</small>
   <small v-else-if="!active.cargo.items.length">{{tr('Leeg')}}</small>
  </div>
  <div v-if="current" class="info site-info">
   <div class="heading"><b>{{current.name}}</b><button :aria-label="tr('Gebouw centreren')" @click="emit('inspect',current)"><LocateFixed/></button><button :aria-label="tr('Gebouw sluiten')" @click="clear"><X/></button></div>
   <select v-if="neighbors.length>1" v-model="siteId" :aria-label="tr('Gebouwen op deze plek')" @change="current&&emit('center',current)">
    <option v-for="s in neighbors" :key="s.id" :value="s.id">{{s.name}} · {{tr(marker(s).name)}} · {{s.recipe||s.id.slice(-6)}} · {{s.z==null?'':fmt(s.z/100)+' m'}}</option>
   </select>
   <small>X {{fmt(current.x/100)}} m · Y {{fmt(current.y/100)}} m {{current.z==null?'':'· Z '+fmt(current.z/100)+' m'}}</small>
   <small>{{tr(labels[current.mode])}} <strong v-if="current.mode!=='storage'" :style="{color:marker(current).color}">{{marker(current).symbol}} {{tr(marker(current).name)}}</strong> {{current.power==null?'':'· '+fmt(current.power)+' MW'}}</small>
   <small v-if="current.state==='Inactief'&&current.reason">{{tr(current.reason)}} {{current.reason==='Oorzaak onbekend'?tr(current.detail):current.detail}}</small>
   <small v-if="current.capacity!=null">{{tr('Capaciteit')}} {{fmt(current.capacity)}} MW</small>
   <h3 v-if="current.recipe">{{current.recipe}}</h3>
   <template v-for="part in [{title:'Productie',items:current.made},{title:'Verbruik',items:current.used}]" :key="part.title">
    <h3 v-if="part.items?.length">{{tr(part.title)}}</h3>
    <div v-for="row in part.items" :key="row.name" class="cargo">{{row.name}}<b>{{row.rate==null?'—':fmt(row.rate)+' '+tr(transport(row.name).unit)}}</b></div>
   </template>
   <template v-for="entry in stocks(current)" :key="entry.name">
    <h3>{{tr(entry.name)}}</h3>
    <div class="cargo" v-for="item in entry.data?.items" :key="item.name">{{item.name}}<b>{{fmt(item.amount)}}</b></div>
    <small v-if="!entry.data?.items.length">{{tr('Leeg')}}</small>
   </template>
   <small v-if="current.cargo?.missing">{{tr('Inhoud onbekend')}}</small>
  </div>
 </div>
</template>
<style scoped>
.last-site{position:absolute;transform:translate(-50%,-50%);z-index:3;display:flex;align-items:center;gap:8px;padding:8px 12px;border:1px solid var(--amber);background:#121c29;color:var(--amber);border-radius:8px}
.last-site.segment{transform:translate(-50%,calc(-100% - 14px));max-width:320px;overflow-wrap:anywhere}
.last-site.segment::after{content:'';position:absolute;left:50%;top:calc(100% + 15px);transform:translate(-50%,-50%);width:12px;height:12px;background:var(--amber);border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 4px #121c29bb}
.player{--hue:#ff93ce}.factory,.extractor,.generator{--hue:#ffbd66}.storage{--hue:#c4a4ff}
.vehicle-pin.building{width:28px;height:28px;border-radius:7px}.vehicle-pin.player{z-index:1;box-shadow:0 0 0 6px #ff93ce38}
.locate{color:#ff93ce;width:100%;margin-top:7px}.switches button{min-width:30%}
.train{--hue:#80caff}.truck{--hue:#72efc2}
.vehicle-pin{position:absolute;transform:translate(-50%,-50%);border-radius:50%;width:32px;height:32px;padding:0;justify-content:center;background:#101b28;color:var(--hue);border:2px solid currentColor;box-shadow:0 2px 6px #000b}
.vehicle-pin:disabled{pointer-events:none;opacity:.35}
.vehicle-pin:hover,.vehicle-pin.picked{z-index:2;background:var(--hue);color:#091820;border-color:white;box-shadow:0 0 0 5px #fff3}
.fleet{position:absolute;right:14px;top:14px;max-width:calc(100% - 78px);width:280px;max-height:calc(100% - 28px);overflow:auto;touch-action:pan-y;cursor:auto;padding:10px;background:#101b29f5;border:1px solid #405469;border-radius:12px;box-shadow:0 4px 18px #0005;z-index:4;font-size:13px;overflow-wrap:anywhere}
.switches,.heading,.cargo,.destination{display:flex;align-items:center;gap:6px;justify-content:space-between}
.switches{flex-wrap:wrap}.switches button{flex:1;justify-content:center;font-size:12px}.switches button:first-child{flex:auto}
.fleet button{padding:7px}.switches [aria-pressed=true]{color:var(--hue,var(--mint))}.switches [aria-pressed=false]{opacity:.6}
.fleet select{width:100%;margin:7px 0 0}.fleet small{margin-top:5px}
.info{padding:10px 3px 4px}.heading b{margin-right:auto;font-size:16px}
.destination,.cargo{border-top:1px solid var(--line);padding:8px 0}.destination{margin-top:10px}.destination strong{color:var(--mint);text-align:right}
h3{font-size:13px;color:var(--amber);margin:14px 0 8px}
.view3d{width:100%;margin-bottom:8px;justify-content:center;color:var(--amber)}
.building.cached{border-style:dashed}
.badges{display:flex;position:absolute;bottom:-7px;right:-5px;padding:1px 3px;gap:2px;background:#0b1521;border-radius:4px;box-shadow:0 1px 3px #0009}
i{font: bold 10px/12px system-ui}
.filters{margin:10px 0;padding:9px 0;border-block:1px solid var(--line)}
.filters button{font-size:12px;padding:4px;gap:5px}
.filters select{padding:7px}
.legend{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:7px}
.legend button{justify-content:flex-start;border-color:transparent;background:transparent}
.legend i{color:var(--hue);width:12px}
.legend strong{margin-left:auto}
.legend button:hover,.legend button[aria-pressed=true]{background:#203043;border-color:var(--hue)}
</style>
