<script setup lang="ts">
import {tr} from "./i18n"
import {computed,ref,onUnmounted,watch} from 'vue'
import {ArrowLeft,ArrowRight,Copy,GripVertical,Plus,RotateCcw,X,Check} from '@lucide/vue'
import {extras} from './advice'
import type {Widget} from './account'

const props=defineProps<{editing:boolean,status:string}>()
defineEmits<{finish:[]}>()
const saved=defineModel<Widget[]>()
const options=[
 ['made','Opwekking',3],['used','Verbruik',3],['capacity','Capaciteit',3],['active','Actieve machines',3],
 ['power','Stroomnetten',8],['transport','Wereld en transport',4],['products','Producten, machines en opslag',12],
 ['alerts','Storingen',4],['stock','Grootste voorraden',4],['idle','Stilstaande machines',4],
 ['elevator','Ruimtelift',4],['trends','Trendgrafiek',8],...extras
] as const
const widths=[3,4,6,8,9,12]
const defaults=options.slice(0,7).map(([id,,width])=>({id,width}))
// Existing layouts have one tile per type. Keep those keys until a copy is created.
const keyOf=(w:Widget)=>w.instance||w.id
function add(widget:Widget,index=list.value.length){
 const copy=list.value.slice()
 copy.splice(index,0,{...widget,instance:crypto.randomUUID()})
 saved.value=copy
}
const list=computed<Widget[]>(()=>{
 const seen=new Set<string>()
 const valid=Array.isArray(saved.value)?saved.value.filter(w=>w&&options.some(([id])=>id===w.id)&&widths.includes(w.width)&&!seen.has(keyOf(w))&&seen.add(keyOf(w))):[]
 return valid.length?valid:defaults
})
const available=computed(()=>options.filter(([id])=>id==='active'||!list.value.some(w=>w.id===id)))
const title=(id:string)=>options.find(o=>o[0]===id)?.[1]
const moving=ref(-1),over=ref(-1)
function reorder(from:number,to:number){
 const copy=list.value.slice()
 if(from>=0&&from<copy.length&&to>=0&&to<copy.length&&from!==to)
  copy.splice(to,0,copy.splice(from,1)[0])
 return copy
}
function move(from:number,to:number){saved.value=reorder(from,to)}
const preview=computed(()=>moving.value<0?list.value:reorder(moving.value,over.value))
const x=ref(0),y=ref(0),inside=ref(false)
let drag:{board:HTMLElement,dialog:HTMLDialogElement,pointer:number,from:number,x:number,y:number}|undefined
let frame=0
function cancel(){
 const d=drag
 drag=undefined
 if(d?.board.hasPointerCapture(d.pointer))d.board.releasePointerCapture(d.pointer)
 cancelAnimationFrame(frame)
 window.removeEventListener('keydown',escape,true)
 window.removeEventListener('blur',cancel)
 moving.value=over.value=-1
 inside.value=false
}
function escape(e:KeyboardEvent){
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel()}
}
function begin(e:PointerEvent,index:number){
 if(drag||!e.isPrimary||e.button!==0||(e.target as Element).closest('button,select,option'))return
 const board=(e.currentTarget as HTMLElement).closest<HTMLElement>('.board')!
 const dialog=board.closest('dialog')!
 board.setPointerCapture(e.pointerId)
 drag={board,dialog,pointer:e.pointerId,from:index,x:e.clientX,y:e.clientY}
 window.addEventListener('keydown',escape,true)
 window.addEventListener('blur',cancel)
}
function hit(){
 if(!drag)return
 const target=document.elementFromPoint(x.value,y.value)
 inside.value=!!target&&drag.board.contains(target)
 if(!inside.value)return
 // Hit the final grid positions, independent of in-flight FLIP transforms.
 const box=drag.board.getBoundingClientRect()
 const px=x.value-box.left,py=y.value-box.top
 const i=Array.from(drag.board.querySelectorAll<HTMLElement>(':scope > .tile')).findIndex(tile=>
  px>=tile.offsetLeft&&px<=tile.offsetLeft+tile.offsetWidth&&py>=tile.offsetTop&&py<=tile.offsetTop+tile.offsetHeight)
 if(i>=0)over.value=i
}
function scroll(){
 if(!drag)return
 const dialog=drag.dialog,top=dialog.querySelector('.top')?.getBoundingClientRect().bottom??0
 const dy=y.value>innerHeight-60?12:y.value<top+40?-12:0
 const old=dialog.scrollTop
 if(dy)dialog.scrollTop+=dy
 if(old!==dialog.scrollTop)hit()
 frame=requestAnimationFrame(scroll)
}
function hover(e:PointerEvent){
 if(!drag||drag.pointer!==e.pointerId)return
 if(moving.value<0){
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return
  moving.value=over.value=drag.from
  frame=requestAnimationFrame(scroll)
 }
 x.value=e.clientX;y.value=e.clientY
 hit()
}
function finish(e:PointerEvent){
 if(!drag||drag.pointer!==e.pointerId)return
 if(inside.value&&moving.value!==over.value)move(moving.value,over.value)
 cancel()
}
watch(()=>props.editing,cancel)
onUnmounted(cancel)
function update(i:number,patch:Partial<Widget>){
 saved.value=list.value.map((w,index)=>index===i?{...w,...patch}:w)
}
function filter(i:number,field:'machine'|'state',value:string){
 update(i,{[field]:value||undefined})
}
function width(i:number,event:Event){
 const width=Number((event.target as HTMLSelectElement).value)
 update(i,{width})
}
</script>
<template>
 <div v-if="props.editing" class="palette">
  <div class="headings"><strong>{{tr('Dashboard indelen')}}</strong><small role="status">{{tr(status)}}</small>
   <button @click="saved=undefined"><RotateCcw/>{{tr('Standaardindeling')}}</button>
   <button class="accent" @click="$emit('finish')"><Check/>{{tr('Klaar')}}</button>
  </div>
  <p>{{tr('Sleep een widget naar een andere plek of gebruik de pijlen. De breedte geldt voor grote schermen.')}}</p>
  <div class="add"><span>{{tr('Widget toevoegen')}}</span>
   <button v-for="[id,label,size] in available" :key="id" @click="add({id,width:size})"><Plus/>{{tr(label)}}</button>
   <small v-if="!available.length">{{tr('Alle widgets staan op je dashboard.')}}</small>
  </div>
 </div>
 <div class="board" :class="{dragging:moving>=0}" @pointermove="hover" @pointerup="finish" @pointercancel="cancel" @lostpointercapture.self="cancel">
  <TransitionGroup name="arrange">
  <div v-for="(w,i) in preview" :key="keyOf(w)" :data-instance="keyOf(w)" :data-widget="w.id" class="tile" :class="{wide:w.width>=8,over:over===i&&inside,editing}" :style="{'--span':w.width}">
   <div v-if="editing" class="editbar" @pointerdown="begin($event,i)">
    <GripVertical/><strong>{{tr(title(w.id))}}</strong>
    <div class="actions-row">
     <button :disabled="i===0" :aria-label="tr(title(w.id))+tr(' eerder')" @click="move(i,i-1)"><ArrowLeft/></button>
     <button :disabled="i===list.length-1" :aria-label="tr(title(w.id))+tr(' later')" @click="move(i,i+1)"><ArrowRight/></button>
     <select :aria-label="tr('Breedte ')+tr(title(w.id))" :value="w.width" @change="width(i,$event)">
      <option v-for="size in widths" :key="size" :value="size">{{Math.round(100*size/12)}}%</option>
     </select>
     <button :aria-label="tr('Dupliceren')+' · '+tr(title(w.id))" :title="tr('Dupliceren')" @click="add(w,i+1)"><Copy/></button>
     <button :disabled="list.length===1" :aria-label="tr(title(w.id))+tr(' verbergen')" @click="saved=list.filter(a=>keyOf(a)!==keyOf(w))"><X/></button>
    </div>
   </div>
   <slot :name="w.id" :widget="w" :update="(patch:Pick<Widget,'tab'|'query'|'balance'>)=>update(i,patch)" :filter="(field:'machine'|'state',value:string)=>filter(i,field,value)"/>
   <div class="landing" v-if="i===over&&inside"><span>{{tr(title(w.id))}} · {{i+1}} / {{list.length}}</span></div>
  </div>
  </TransitionGroup>
  <div v-if="moving>=0" class="floating" :class="{outside:!inside}" :style="{left:x+'px',top:y+'px'}">
   <GripVertical/>{{tr(title(list[moving]?.id))}} <b>{{inside?(over+1)+' / '+list.length:'×'}}</b>
  </div>
 </div>
</template>
<style scoped>
.board{position:relative;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px}
.tile{min-width:0;grid-column:span var(--span);display:flex;flex-direction:column;container-type:inline-size}
.tile :slotted(.card),.tile :slotted(.history){flex:1}
.editing{outline:1px dashed #536782;border-radius:14px;background:#1a293b}
.arrange-move{transition:transform .18s ease-out}
@media(prefers-reduced-motion:reduce){.arrange-move{transition:none}}
.dragging{cursor:grabbing;user-select:none;overflow-anchor:none}
.dragging .tile>*{pointer-events:none}
.over{position:relative;outline:2px dashed var(--amber);background:#352c21}
.over>*:not(.landing){opacity:.22}
.landing{position:absolute;inset:0;display:grid;place-items:center}
.landing span,.floating{padding:9px 14px;border-radius:9px;background:#ffbc5f;color:#151921;font-size:14px;font-weight:700}
.floating{position:fixed;z-index:10;pointer-events:none;transform:translate(-50%,14px);display:flex;align-items:center;gap:8px;box-shadow:0 8px 26px #0009;white-space:nowrap;max-width:90vw}
.floating.outside{background:#a5b4ca}
.floating b{background:#171f2b;color:white;padding:2px 6px;border-radius:6px}
.editbar{touch-action:none;user-select:none}
.editbar .actions-row{touch-action:auto}
.palette{background:#152132;border:1px solid #42516a;padding:16px 20px;border-radius:12px}
.palette p{color:#acbdcf;margin:8px 0 14px}
.headings,.add,.editbar,.actions-row{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.headings strong{font-size:17px}
.headings small{margin-right:auto}
.add span{margin-right:8px;color:var(--mint)}
.editbar{padding:9px;cursor:grab;color:#c1d3e2;font-size:13px}
.editbar:active{cursor:grabbing}
.actions-row{margin-left:auto}
.editbar select,.editbar button,.palette button{padding:6px 9px;width:auto;margin:0;font-size:13px}
.editbar button:disabled{opacity:.35}
@media(max-width:1100px){.tile{grid-column:span 6}.tile.wide{grid-column:span 12}}
@media(max-width:740px){.tile{grid-column:span 12}}
</style>
