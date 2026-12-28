<script setup lang="ts">
import {tr,language} from "./i18n"
import {computed,ref,shallowRef,onMounted,onUnmounted,watch} from 'vue'
import {TrainFront,Truck,X,LocateFixed,Radio,UserRound,Factory,Package,Pickaxe,Zap} from '@lucide/vue'
import type {MachineTarget} from './machines'
import {api,type World} from './account'
import {fmt,transport} from './model'
type Point={x:number,y:number}
type Mode='train'|'truck'|'player'
type Building='factory'|'extractor'|'generator'|'storage'
type Stock={items:{name:string,amount:number}[],missing:boolean}
type Rate={name:string,rate:number|null}
type Site=Point&{id:string,name:string,z:number|null,mode:Building,recipe?:string,state?:string,power?:number|null,capacity?:number|null,made?:Rate[],used?:Rate[],input?:Stock,output?:Stock,cargo?:Stock}
type Sites={offlineAt?:number,session:string,sites:Site[],missing:Building[]}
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
const shown=computed(()=>buildings.value.filter(v=>v.mode==='storage'?stores.value:machines.value))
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
 return [...cells.values()].map(group=>({group,v:group.find(v=>v.id===siteId.value)??group[0]}))
})
function inspect(v:Site,group:Site[]){
 clear()
 siteId.value=v.id
 nearby.value=group.map(s=>s.id)
 emit('select')
 if(group.length>1)emit('inspect',v)
}
watch([shown,()=>props.target],([list,target])=>{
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
  const result:Sites=await api('sites',undefined,'GET',props.world)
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
watch(()=>props.placing,clear)
watch([trains,trucks,players,machines,stores],()=>{if(!active.value&&!current.value)clear()})
onMounted(()=>{document.addEventListener('visibilitychange',reset);reset()})
onUnmounted(()=>{document.removeEventListener('visibilitychange',reset);siteVersion++;clearTimeout(siteTimer);version++;clearTimeout(timer);cancelAnimationFrame(animation)})
</script>
<template>
 <div class="last-site" v-if="target&&discovered(target.position)" :style="{left:sx(target.position.x)+'px',top:sy(target.position.y)+'px'}" @pointerdown.stop>
  <Factory/>{{target.name}} · {{tr('Laatste meting')}}<button @click="emit('located')" :aria-label="tr('Sluiten')"><X/></button>
 </div>
 <button v-for="{v,group} in pins" :key="v.id" class="vehicle-pin building" :class="[v.mode,{picked:siteId===v.id}]" :disabled="placing"
  :style="{left:sx(v.x)+'px',top:sy(v.y)+'px'}" :title="group.length>1?group.length+' gebouwen · inzoomen':v.name"
  @pointerdown.stop @click.stop="inspect(v,group)">
  <b v-if="group.length>1">{{group.length}}</b><component v-else :is="icons[v.mode]"/>
 </button>
 <button v-for="v in visible" :key="v.id" class="vehicle-pin" :class="[v.mode,{picked:selected===v.id}]" :disabled="placing"
 :style="{left:sx(point(v).x)+'px',top:sy(point(v).y)+'px'}" :title="label(v)+' · '+v.name+(v.next?' → '+v.next:'')"
 @pointerdown.stop @click.stop="pick(v.id)">
 <component :is="icons[v.mode]"/>
 </button>
 <div v-if="!placing" class="fleet" @pointerdown.stop @wheel.stop>
  <div class="switches">
   <button :aria-pressed="enabled" :aria-label="tr('Live voertuigen')" @click="enabled=!enabled"><Radio/>{{tr(status)}}</button>
   <template v-if="enabled&&frame">
    <button class="train" :title="tr('Treinen')" :aria-label="tr('Treinen')" :aria-pressed="trains" @click="trains=!trains"><TrainFront/>{{count('train')}}</button>
    <button class="truck" :title="tr('Vrachtwagens')" :aria-label="tr('Vrachtwagens')" :aria-pressed="trucks" @click="trucks=!trucks"><Truck/>{{count('truck')}}</button>
    <button class="player" :aria-label="tr('Spelers')" :title="tr('Spelers')" :aria-pressed="players" @click="players=!players"><UserRound/>{{count('player')}}</button>
    <button class="factory" :aria-label="tr('Machines')" :title="tr('Machines')" :aria-pressed="machines" @click="machines=!machines"><Factory/>{{buildings.filter(v=>v.mode!=='storage').length}}</button>
    <button class="storage" :aria-label="tr('Opslag')" :title="tr('Opslag')" :aria-pressed="stores" @click="stores=!stores"><Package/>{{buildings.filter(v=>v.mode==='storage').length}}</button>
   </template>
  </div>
  <small v-if="frame">FRM · {{frame.session}}</small>
  <small v-if="frame?.offlineAt">{{tr('Laatst bekende positie ·')}} {{new Date(frame.offlineAt).toLocaleString(language)}}</small>
  <small v-if="sites?.offlineAt">{{tr('Gebouwen ·')}} {{new Date(sites.offlineAt).toLocaleString(language)}}</small>
  <small v-else-if="siteError">{{tr('Gebouwgegevens ontbreken')}}</small>
  <small v-if="frame&&(frame.missing.length||sites?.missing.length)">{{tr('Geen gegevens voor')}} {{[...frame.missing,...(sites?.missing??[])].map(m=>labels[m]).join(', ')}}</small>
  <button class="locate" v-for="p in visible.filter(v=>v.mode==='player')" :key="p.id" @click="pick(p.id);emit('inspect',p)"><LocateFixed/>{{p.name}}</button>
  <select v-if="visible.some(v=>v.mode!=='player')" :aria-label="tr('Voertuig opzoeken')" :value="selected" @change="pick(($event.target as HTMLSelectElement).value,true)">
   <option value="">{{tr('Voertuig opzoeken…')}}</option>
   <option v-for="v in visible.filter(v=>v.mode!=='player')" :key="v.id" :value="v.id">{{v.name}} · {{v.id.split('-').slice(1).join('-').slice(-6)}} → {{v.next||tr('Onbekend')}}</option>
  </select>
  <div v-if="active" class="info">
   <div class="heading"><b>{{active.name}}</b><button :title="tr('Centreren')" :aria-label="tr('Voertuig centreren')" @click="emit('center',point(active))"><LocateFixed/></button><button :aria-label="tr('Voertuig sluiten')" @click="clear"><X/></button></div>
   <template v-if="active.mode!=='player'">
   <small>{{tr(label(active))}} · {{active.id.split('-').slice(1).join('-').slice(-6)}} · {{tr(active.state)}} {{active.speed===null?'':' · '+fmt(active.speed)+' km/u'}}</small>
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
    <option v-for="s in neighbors" :key="s.id" :value="s.id">{{s.name}} · {{s.recipe||s.id.slice(-6)}} · {{s.z==null?'':fmt(s.z/100)+' m'}}</option>
   </select>
   <small>X {{fmt(current.x/100)}} m · Y {{fmt(current.y/100)}} m {{current.z==null?'':'· Z '+fmt(current.z/100)+' m'}}</small>
   <small>{{tr(labels[current.mode])}} {{tr(current.state)}} {{current.power==null?'':'· '+fmt(current.power)+' MW'}}</small>
   <small v-if="current.capacity!=null">{{tr('Capaciteit')}} {{fmt(current.capacity)}} MW</small>
   <h3 v-if="current.recipe">{{current.recipe}}</h3>
   <template v-for="part in [{title:'Productie',items:current.made},{title:'Verbruik',items:current.used}]" :key="part.title">
    <h3 v-if="part.items?.length">{{tr(part.title)}}</h3>
    <div v-for="row in part.items" :key="row.name" class="cargo">{{row.name}}<b>{{row.rate==null?'—':fmt(row.rate)+' '+transport(row.name).unit}}</b></div>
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
</style>
