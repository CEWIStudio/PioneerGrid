<script setup lang="ts">
import {tr} from "./i18n"
import Brand from "./Brand.vue"
import {computed,ref,onMounted,onUnmounted} from 'vue'
import {ArrowLeft,Factory,MapPin,Plus,Minus,Maximize2,X,Route,Check,Search,Grid3x3} from '@lucide/vue'
import type {MachineTarget} from './machines'
import MapFog from './MapFog.vue'
import {useExploration} from './exploration'
import Terrain from './Terrain.vue'
import FleetLayer from './FleetLayer.vue'
const fleet=ref<InstanceType<typeof FleetLayer>>()
import type {MapLayer,World} from './account'
import world from './world.json'
import {icon,fmt} from './model'
type Point={x:number,y:number}
type Site={id:string,name:string,pin?:Point}
const props=defineProps<{target?:MachineTarget,saveWorld:World,items:Site[],fromGrid?:boolean,active:string,worldName:string,status:string,layers?:boolean[][]}>()
const emit=defineEmits<{layers:[v:boolean[][]],back:[],open:[id:string],pin:[p?:Point,id?:string]}>()
const preference=defineModel<MapLayer>('mapLayer')
const fallback=ref<MapLayer>()
const gridVisible=ref(true)
const layer=computed<MapLayer>({
 get:()=>fallback.value??(preference.value===''||preference.value==='gameLayer'?preference.value:'realisticLayer'),
 set:value=>{fallback.value=undefined;preference.value=value}
})
function unavailable(){
 fallback.value=fallback.value!==undefined?'':layer.value==='realisticLayer'?'gameLayer':'realisticLayer'
}
const current=computed(()=>props.items.find(f=>f.id===props.active)!)
const names=['Onzuiver','Normaal','Puur']
const colors=['#eddaae','#86c7ff','#f99e68','#ffdc4c','#d4cafa','#8f9cf5','#ede545','#ef9174','#ffa3dd','#80e78c','#ce88ff','#90ede7','#aaa6ff','#4fb0ee','#e8f4fc']
const defaults=()=>world.layers.map(l=>[0,1,2].map(q=>l.name==='Iron Ore'||(l.name==='Coal'&&q===2)))
const enabled=ref(defaults())
try{const saved=props.layers;if(Array.isArray(saved)&&saved.length===enabled.value.length&&saved.every(a=>Array.isArray(a)&&a.length===3))enabled.value=saved.map(row=>[...row])}catch{}
function save(){emit('layers',enabled.value.map(row=>[...row]))}
function toggle(i:number,q:number){
 const a=enabled.value[i]
 if(q<0)enabled.value[i]=a.map(()=>!a.every(Boolean))
 else a[q]=!a[q]
 save()
}
const all=world.layers.flatMap((l,i)=>l.points.map(p=>({...p,i,name:l.name})))
const {full,failed,points,discovered,refresh}=useExploration(props.saveWorld)
const known=computed(()=>world.layers.map((l,i)=>({...l,i,points:l.points.filter(discovered)})).filter(l=>l.points.length))
const chooser=ref<HTMLDialogElement>(),query=ref('')
const chosen=computed(()=>known.value.filter(l=>enabled.value[l.i].some(Boolean)))
const aliases:Record<string,string>={'Limestone':'kalksteen','Iron Ore':'ijzer ijzererts','Copper Ore':'koper kopererts','Caterium Ore':'cateriumerts','Coal':'kolen steenkool','Crude Oil':'olie aardolie','Sulfur':'zwavel','Bauxite':'bauxiet','Raw Quartz':'kwarts','Nitrogen Gas':'stikstof','Geysers':'geisers'}
const choices=computed(()=>known.value.filter(l=>
 (l.name+' '+(aliases[l.name.split(' · ')[0]]||'')).toLowerCase().includes(query.value.trim().toLowerCase())))
function choose(i:number){
 enabled.value[i]=Array(3).fill(!enabled.value[i].some(Boolean))
 selected.value=undefined
 save()
}
const visible=computed(()=>all.filter(p=>enabled.value[p.i][p.q]&&discovered(p)))
function reveal(value:boolean){
 if(value===full.value)return
 if(value&&pendingTarget.value)centerTarget()
 else if(value)fit()
 else if(latest){focus.value={...latest};scale.value=.009}
 full.value=value
 selected.value=undefined
 fleet.value?.clear()
}
const pendingTarget=ref(props.target)
let latest:Point|undefined,centered=!!props.target
function centerTarget(){
 if(!pendingTarget.value)return
 const {x,y}=pendingTarget.value.position
 focus.value={x,y}
 scale.value=.05
}
function arrival(p?:Point){
 latest=p??latest
 void refresh()
 if(!centered&&!full.value&&p&&!placing.value){
  focus.value={x:p.x,y:p.y}
  scale.value=.009
 }
 if(p)centered=true
}
const selected=ref<typeof all[number]>()
const placing=ref(props.saveWorld.role!=='viewer'&&!!props.fromGrid&&!current.value.pin),roads=ref(false)
const board=ref<HTMLElement>(),w=ref(1),h=ref(1)
const focus=ref({x:49935,y:56030}),scale=ref(.001)
// Multiples of an 8 m foundation, anchored at the world origin in centimetres.
const gridMeters=computed(()=>8*2**Math.max(0,Math.ceil(Math.log2(36/(800*scale.value)))))
const cell=computed(()=>gridMeters.value*100*scale.value)
const sx=(x:number)=>(x-focus.value.x)*scale.value+w.value/2
const sy=(y:number)=>(y-focus.value.y)*scale.value+h.value/2
function fit(){
 focus.value={x:54250,y:-2674}
 scale.value=Math.min(w.value/810000,h.value/810000)
}
function zoom(f:number,x=w.value/2,y=h.value/2){
 const next=Math.max(.00025,Math.min(.06,scale.value*f))
 focus.value.x+=(x-w.value/2)*(1/scale.value-1/next)
 focus.value.y+=(y-h.value/2)*(1/scale.value-1/next)
 scale.value=next
}
let start:Point|undefined
const moving=ref<{id:string,px:number,py:number,origin:Point,p:Point,dragged:boolean,pointer:number}>()
function grab(e:PointerEvent,f:Site){
 if(props.saveWorld.role==='viewer'){emit('open',f.id);return}
 if(e.button!==0||!f.pin)return
 e.preventDefault()
 ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
 moving.value={id:f.id,px:e.clientX,py:e.clientY,origin:f.pin,p:f.pin,dragged:false,pointer:e.pointerId}
}
function slide(e:PointerEvent){
 const m=moving.value
 if(!m||m.pointer!==e.pointerId)return
 const dx=e.clientX-m.px,dy=e.clientY-m.py
 if(!m.dragged&&Math.hypot(dx,dy)<4)return
 m.dragged=true
 m.p={x:Math.round(m.origin.x+dx/scale.value),y:Math.round(m.origin.y+dy/scale.value)}
}
function release(e:PointerEvent){
 const m=moving.value
 if(!m||m.pointer!==e.pointerId)return
 moving.value=undefined
 if(m.dragged&&!discovered(m.p))return
 if(m.dragged)emit('pin',m.p,m.id)
 else emit('open',m.id)
}
function pos(f:Site){return moving.value?.id===f.id?moving.value.p:f.pin!}

function down(e:PointerEvent){
 if(moving.value)return
 fleet.value?.clear()
 if(placing.value){
 const b=board.value!.getBoundingClientRect()
 const pin={x:Math.round(focus.value.x+(e.clientX-b.left-w.value/2)/scale.value),y:Math.round(focus.value.y+(e.clientY-b.top-h.value/2)/scale.value)}
 if(!discovered(pin))return
 emit('pin',pin)
 placing.value=false;return
 }
 selected.value=undefined
 start={x:e.clientX,y:e.clientY};board.value!.setPointerCapture(e.pointerId)
}
function pan(e:PointerEvent){
 if(!start)return
 focus.value.x-=(e.clientX-start.x)/scale.value;focus.value.y-=(e.clientY-start.y)/scale.value
 start={x:e.clientX,y:e.clientY}
}
function wheel(e:WheelEvent){
 if(moving.value)return
 const b=board.value!.getBoundingClientRect()
 zoom(e.deltaY<0?1.23:1/1.23,e.clientX-b.left,e.clientY-b.top)
}
const observer=new ResizeObserver(()=>{w.value=board.value!.clientWidth;h.value=board.value!.clientHeight})
onMounted(()=>{w.value=board.value!.clientWidth;h.value=board.value!.clientHeight;if(props.target)centerTarget();else fit();observer.observe(board.value!)})
onUnmounted(()=>observer.disconnect())
const line=(points:number[][])=>points.map(p=>p.join(',')).join(' ')
const scaleBar=computed(()=>[10,20,50,100,200,500,1000,2000,5000].find(v=>v*100*scale.value>=50)||5000)
const placed=computed(()=>props.items.filter(f=>f.pin&&discovered(f.pin)))
const distance=computed(()=>{const a=current.value.pin,b=selected.value;return a&&b?Math.round(Math.hypot(a.x-b.x,a.y-b.y)/100):null})
</script>
<template>
<div class="atlas">
<header><Brand/><slot name="mode"/><strong>{{tr('Wereldkaart')}}</strong><small>{{worldName}} · {{visible.length}} {{tr('locaties')}}</small><small>{{tr(status)}}</small><button style="margin-left:auto" @click="emit('back')"><ArrowLeft/>{{fromGrid?tr('Fabrieksoverzicht'):tr('Editor')}}</button><slot name="profile"/></header>
<div class="layout">
<aside>
 <div class="reveal">
  <button :aria-pressed="!full" @click="reveal(false)">{{tr('Verkend gebied')}}</button>
  <button :aria-pressed="full" @click="reveal(true)">{{tr('Toon hele wereld')}}</button>
  <small v-if="!full">{{tr('Tot 150 m rond alle spelers · gedeeld per wereld')}}</small>
 </div>
 <div class="library"><h2>{{tr('Grondstoffen')}} <small>{{chosen.length}}</small></h2>
 <button class="add-resource" @click="query='';chooser?.showModal()"><Plus/>{{tr('Grondstof toevoegen')}}</button>
 <dialog ref="chooser" aria-labelledby="pick-title" class="picker">
  <h2 id="pick-title">{{tr('Grondstoffen')}}<button :aria-label="tr('Sluiten')" @click="chooser?.close()"><X/></button></h2>
  <label class="find"><Search/><input autofocus type="search" v-model="query" :aria-label="tr('Zoek grondstof')" :placeholder="tr('Zoek grondstof')"></label>
  <div class="options">
   <button v-for="l in choices" :key="l.i" class="option" :aria-pressed="enabled[l.i].some(Boolean)" @click="choose(l.i)">
    <img v-if="l.i!==14" :src="icon(l.icon)" alt=""><span>{{l.name}}</span><small>{{l.points.length}}</small>
    <Check v-if="enabled[l.i].some(Boolean)"/><Plus v-else/>
   </button>
   <small v-if="!choices.length" class="none">{{tr(known.length?'Geen resultaten':'Nog geen grondstoffen ontdekt.')}}</small>
  </div>
  <button class="accent done" @click="chooser?.close()">{{tr('Gereed')}} · {{chosen.length}}</button>
 </dialog>
 <div class="actions"><button @click="enabled=defaults();save();selected=undefined">{{tr('IJzer + pure kolen')}}</button><button @click="enabled=enabled.map(()=>[false,false,false]);save();selected=undefined">{{tr('Wis')}}</button></div>
 </div>
 <div class="layers">
 <small class="none" v-if="!known.length">{{tr('Nog geen grondstoffen ontdekt.')}}</small>
 <small class="none" v-else-if="!chosen.length">{{tr('Kies de grondstoffen die je op de kaart wilt zien.')}}</small>
 <div v-for="l in chosen" :key="l.name" class="layer">
 <div class="resource-row">
 <button class="resource" :style="{color:colors[l.i]}" @click="toggle(l.i,-1);selected=undefined"><img v-if="l.i!==14" :src="icon(l.icon)" alt="">{{l.name}}<small>{{l.points.length}}</small></button>
 <button class="remove" :aria-label="tr('Verwijder')+' '+l.name" @click="choose(l.i)"><X/></button></div>
 <div class="quality"><button v-for="(n,q) in names" :key="n" :disabled="!l.points.some(p=>p.q===q)" :aria-pressed="enabled[l.i][q]" :class="{on:enabled[l.i][q]}" @click="toggle(l.i,q);selected=undefined">{{tr(n)}}</button></div>
 </div></div>
 <div class="credits">
 <a href="https://ficsit-atlas.com/" target="_blank" rel="noopener noreferrer">{{tr('Terrein · FICSIT Atlas ↗')}}</a>
 <a href="https://satisfactory-calculator.com/en/interactive-map" target="_blank" rel="noopener">{{tr('Kaartdata · Satisfactory Calculator ↗')}}</a>
 </div>
</aside>
<section>
<div class="metrics"><strong>{{current.name}}</strong><button v-if="!current.pin&&saveWorld.role!=='viewer'" :class="{accent:placing}" @click="placing=!placing;selected=undefined"><MapPin/>{{placing?tr('Annuleren'):current.pin?tr('Verplaatsen'):tr('Fabriek plaatsen')}}</button>
<button v-if="current.pin&&discovered(current.pin)" @click="focus={...current.pin};scale=.004">{{tr('Centreren')}}</button>
<button v-if="current.pin&&saveWorld.role!=='viewer'" @click="emit('pin',undefined)">{{tr('Pin wissen')}}</button>
<select v-model="layer" :aria-label="tr('Kaartlaag')" style="width:auto;margin:0"><option value="realisticLayer">{{tr('Terrein')}}</option><option value="gameLayer">{{tr('Reliëf')}}</option><option value="">{{tr('Schema')}}</option></select>
<button :class="{on:gridVisible}" :aria-pressed="gridVisible" @click="gridVisible=!gridVisible"><Grid3x3/>{{tr('Wereldraster')}} {{gridVisible?gridMeters+' m':''}}</button>
<button :class="{on:roads}" @click="roads=!roads"><Route/>{{tr('Wegen')}}</button></div>
<main class="map" ref="board" :class="{placing}" @wheel.prevent="wheel" @pointerdown="down" @pointermove="pan" @lostpointercapture="start=undefined" @pointerup="start=undefined">
<Terrain v-if="layer" :key="layer" :focus="focus" :w="w" :h="h" :layer="layer" :scale="scale" @unavailable="unavailable"/>
<svg style="position:relative" width="100%" height="100%">
 <defs><pattern id="world-grid" :width="cell" :height="cell" :x="sx(0)" :y="sy(0)" patternUnits="userSpaceOnUse">
  <path :d="'M.5 '+cell+'V.5H'+cell" fill="none" stroke="#e0f3ff" stroke-opacity=".24"/>
 </pattern></defs>
 <polygon v-if="!layer" :points="line(world.border)" :transform="'translate('+sx(0)+' '+sy(0)+') scale('+scale+')'" fill="#172e39" stroke="#527988" vector-effect="non-scaling-stroke"/>
 <g v-if="gridVisible" pointer-events="none">
  <rect width="100%" height="100%" fill="url(#world-grid)"/>
  <path :d="'M'+sx(0)+' 0V'+h+'M0 '+sy(0)+'H'+w" stroke="#ffbf69" stroke-opacity=".6"/>
 </g>
 <g v-if="roads" :transform="'translate('+sx(0)+' '+sy(0)+') scale('+scale+')'">
 <polyline v-for="(r,i) in world.roads" :key="i" :points="line(r)" fill="none" stroke="#60828c" stroke-opacity=".55" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
 </g>
 <text v-for="(s,i) in world.spawn" :key="i" :x="sx(s.x)" :y="sy(s.y)" fill="#edf5ff" stroke="#101c29" stroke-width="3" paint-order="stroke" text-anchor="middle" font-size="12" letter-spacing="2">{{['GRASS FIELDS','ROCKY DESERT','NORTHERN FOREST','DUNE DESERT'][i]}}</text>
 <g v-for="p in visible" :key="p.i+'-'+p.x+'-'+p.y" :transform="'translate('+sx(p.x)+' '+sy(p.y)+')'" class="marker" @pointerdown.stop="fleet?.clear();selected=p">
 <circle v-if="selected===p" r="13" fill="none" stroke="white"/>
 <circle :r="4+p.q*1.6" :fill="colors[p.i]" stroke="#0a1520" stroke-width="1.6"/>
 <circle v-if="p.q===2" r="3" fill="#15222f"/><title>{{p.name}} · {{tr(names[p.q])}}</title>
 </g>
</svg>
<MapFog v-if="!full" :points="points" :scale="scale" :sx="sx" :sy="sy" :w="w" :h="h"/>
<div class="unexplored" v-if="pendingTarget&&!discovered(pendingTarget.position)" @pointerdown.stop>
 <strong>{{pendingTarget.name}}</strong>
 <small>{{tr('Deze locatie is nog niet verkend.')}}</small>
 <button @click="reveal(true)">{{tr('Toon hele wereld')}}</button>
 <button @click="pendingTarget=undefined;fit()">{{tr('Annuleren')}}</button>
</div>
<div class="unexplored" v-else-if="!full&&!points.length">
 <strong>{{failed?tr('Verkenning niet beschikbaar'):tr('Nog geen gebied verkend')}}</strong>
 <small>{{tr('Open een spelsessie met FRM of bekijk de hele wereld.')}}</small>
 <button @pointerdown.stop @click="reveal(true)">{{tr('Toon hele wereld')}}</button>
</div>
<button v-for="f in placed" :key="f.id" class="pin" :style="{left:sx(pos(f).x)+'px',top:sy(pos(f).y)+'px'}" :title="tr('Sleep om te verplaatsen · Klik om te openen')" @pointerdown.stop="grab($event,f)" @pointermove.stop="slide" @pointerup.stop="release" @pointercancel="moving=undefined" @click.stop="!$event.detail && emit('open',f.id)"><Factory/>{{f.name}}</button>
<FleetLayer ref="fleet" :target="pendingTarget" @located="pendingTarget=undefined" :discovered="discovered" @arrival="arrival" :world="saveWorld" :scale="scale" :width="w" :height="h" @inspect="focus={x:$event.x,y:$event.y};scale=Math.min(.06,Math.max(scale*2,.03))" :sx="sx" :sy="sy" :placing="placing" @select="selected=undefined" @center="focus={...$event};scale=Math.max(scale,.004)"/>
<div class="tools" @pointerdown.stop><button :aria-label="tr('Inzoomen')" @click="zoom(1.5)"><Plus/></button><button :aria-label="tr('Uitzoomen')" @click="zoom(1/1.5)"><Minus/></button><button :aria-label="tr('Hele kaart')" @click="fit"><Maximize2/></button></div>
<div class="scale" :style="{width:scaleBar*100*scale+'px'}">{{scaleBar}} m</div>
<button v-if="fallback!==undefined" class="map-retry" @pointerdown.stop @click="fallback=undefined">{{tr('Kaartlaag ontbreekt · Opnieuw proberen')}}</button>
<div class="hint" v-if="placing&&(full||points.length)">{{tr('Klik op de locatie van je fabriek')}}</div>
<div class="detail" v-if="selected" @pointerdown.stop>
<button style="float:right" :aria-label="tr('Sluiten')" @click="selected=undefined"><X/></button>
<strong :style="{color:colors[selected.i]}">{{selected.name}}</strong><p>{{tr(names[selected.q])}} · {{fmt(selected.z/100)}} {{tr('m hoogte')}}</p>
<small>X {{fmt(selected.x/100)}} m · Y {{fmt(selected.y/100)}} m</small>
<p v-if="distance!==null">{{distance}} {{tr('m in vogelvlucht naar')}} {{current.name}}</p>
<button @click="focus={x:selected.x,y:selected.y};scale=Math.max(scale,.007)">{{tr('Bekijk omgeving')}}</button>
</div>
</main>
<footer><small>{{tr('● Onzuiver · ⬤ Normaal · ◉ Puur　 Scrol om te zoomen. Sleep een fabriek om te verplaatsen. Klik om te openen. Bronlocaties kunnen afwijken bij willekeurige verdeling.')}}</small></footer>
</section>
</div>
</div>
</template>
<style scoped>
.reveal{display:grid;gap:6px;padding:12px 14px 0}
.reveal button{justify-content:center}
.reveal [aria-pressed=true]{color:var(--mint);border-color:#468f83;background:#153334}
.none{padding:14px}
.unexplored{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;display:grid;justify-items:center;gap:10px}
.credits{display:grid;padding:8px 13px}
.add-resource,.done{justify-content:center;width:100%}
.add-resource{color:var(--mint);background:#14312f;border-color:#32625e;font-weight:600}
.picker{width:min(380px,94vw);padding:18px;border:1px solid #394e61;background:#121b26;color:inherit;border-radius:14px;box-shadow:0 20px 70px #0008}
.picker::backdrop{background:#040b15a6}
.picker h2 button,.remove{padding:4px;background:none;border-color:transparent;color:#9daec0}
.remove:hover{color:#ff9979}
.find,.resource-row{display:flex;align-items:center;gap:6px}
.find{position:relative}.find svg{position:absolute;left:11px;color:#9daec0}
.find input{width:100%;padding-left:36px}
.options{margin:12px 0;max-height:min(46dvh,390px);overflow:auto;scrollbar-width:thin}
.option{width:100%;background:transparent;border-color:transparent;text-align:left;padding:8px;min-height:44px}
.option small{margin-left:auto}.option img{width:24px;height:24px}
.option[aria-pressed=true]{color:var(--mint);background:#183c3b}
.resource-row{margin-bottom:5px}.resource-row .resource{padding:0;text-align:left}
.quality{flex-wrap:wrap}
.layers{overflow:auto;scrollbar-width:thin}
.layer{padding:9px 14px;border-bottom:1px solid var(--line)}
.resource{border:none;background:none;width:100%;padding:0 0 6px;font-weight:600}
.resource small{margin-left:auto}.resource img{width:24px;height:24px}
.quality{display:flex;gap:4px}.quality button{padding:6px 2px;font-size:12px;flex:1;background:#101923;color:#96aabb}
button.on{color:#8bf1dc;background:#183c3b;border-color:#387e73}button:disabled{opacity:.3}
a{color:#96acbe;padding:4px 0;font-size:12px}
.map{position:relative;overflow:hidden;touch-action:none;cursor:grab;user-select:none;background:#0a151f}
.marker{cursor:pointer}.marker:hover circle{stroke:white}
.placing{cursor:crosshair}.placing .marker,.placing .pin{pointer-events:none}
.pin,.tools,.hint,.scale,.detail{position:absolute}
.pin{cursor:grab;touch-action:none;box-shadow:0 2px 9px #0008;transform:translate(-50%,-100%);background:var(--amber);color:#18202a;font-weight:650;padding:6px 10px;white-space:nowrap;max-width:230px;overflow:hidden}
.pin:active{cursor:grabbing;z-index:3}.tools{top:16px;left:16px;display:grid;gap:5px}
.scale{bottom:18px;left:20px;text-align:center;border-bottom:2px solid white;padding:4px;font-size:12px}
.hint{top:12px;left:50%;transform:translateX(-50%);background:#152433;border-radius:8px;padding:12px;color:var(--amber)}
.detail{bottom:20px;right:20px;padding:18px;background:#101c29;border:1px solid #405469;border-radius:12px;width:272px;box-shadow:0 6px 24px #0005}
.detail strong{font-size:17px}.detail button{padding:6px;margin-top:8px}
.metrics{gap:9px;padding:10px 16px;overflow-x:auto}.metrics strong{margin-right:auto}
.metrics button{white-space:nowrap;flex:none}
.map-retry{position:absolute;left:16px;bottom:60px;font-size:12px;color:var(--amber);z-index:3}
</style>
