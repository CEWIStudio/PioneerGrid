<script setup lang="ts">
import {tr} from "./i18n"
import {computed} from 'vue'
import {BaseEdge,getBezierPath,type Position} from '@xyflow/vue'
import {fmt,type Traffic} from './model'
const props=defineProps<{drag?:{x:number,y:number,out:boolean,position?:Position},id:string,sourceX:number,sourceY:number,targetX:number,targetY:number,sourcePosition:Position,targetPosition:Position,selected?:boolean,traffic?:Traffic,item:string,branch?:boolean,bounds:{x:number,y:number,w:number,h:number,margin:number}[]}>()
const path=computed(()=>{
 const d=props.drag
 if(!d)return getBezierPath(props)
 return getBezierPath({...props,...(d.out
  ?{sourceX:d.x,sourceY:d.y,sourcePosition:d.position??props.sourcePosition}
  :{targetX:d.x,targetY:d.y,targetPosition:d.position??props.targetPosition})})
})
const color=computed(()=>props.traffic?.limited?'#ff4949':props.selected?'#ffb65c':props.traffic?.fluid?'#77bbff':'#58d5c0')
const label=computed(()=>props.traffic?(props.traffic.lanes>1?props.traffic.lanes+'× ':'')+'Mk.'+props.traffic.tier:'?')
// Search along the actual curve before moving a badge off a short connection.
const badge=computed(()=>{
 const curve=document.createElementNS('http://www.w3.org/2000/svg','path')
 curve.setAttribute('d',path.value[0])
 const length=curve.getTotalLength()
 const half=Math.max(22,label.value.length*3.5+7,props.traffic?.limited?38:0,props.branch?30:0)
 const above=props.traffic?.limited?32:14,below=props.branch?28:13
 const free=(x:number,y:number)=>props.bounds.every(b=>
  x+half<b.x-b.margin||x-half>b.x+b.w+b.margin||y+below<b.y-b.margin||y-above>b.y+b.h+b.margin)
 const mid=curve.getPointAtLength(length/2)
 for(const t of [.5,.42,.58,.34,.66,.26,.74,.18,.82,.1,.9]){
  const {x,y}=curve.getPointAtLength(length*t)
  if(free(x,y))return {x,y,dx:0,dy:0}
 }
 for(let radius=26;radius<=520;radius+=16){
  for(const [u,v] of [[0,1],[0,-1],[1,0],[-1,0],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]]){
   const x=mid.x+u*radius,y=mid.y+v*radius
   if(free(x,y))return {x,y,dx:mid.x-x,dy:mid.y-y}
  }
 }
 return {x:mid.x,y:mid.y,dx:0,dy:0}
})
</script>
<template>
 <BaseEdge :class="{bottleneck:traffic?.limited}" :id="id" :path="path[0]" :style="{stroke:color,strokeWidth:2}" :interaction-width="22"/>
 <g v-if="!drag" :data-belt="id" class="belt-label" :class="{blocked:traffic?.limited}" :transform="'translate('+badge.x+' '+badge.y+')'">
  <title>{{item}} · {{traffic?tr(traffic.name)+' '+label+' · '+fmt(traffic.actual)+' / '+fmt(traffic.capacity)+' '+tr(traffic.unit):tr('Geen doorvoer berekend')}} {{tr('· Klik om te wijzigen')}}</title>
  <line v-if="badge.dx||badge.dy" :x2="badge.dx" :y2="badge.dy" :stroke="color" opacity=".7" stroke-dasharray="2 2"/>
  <text v-if="branch&&traffic" y="23" text-anchor="middle" fill="#d2e8eb" stroke="#101620" stroke-width="4" paint-order="stroke">{{fmt(traffic.actual)}}/min</text>
  <rect :x="-Math.max(20,label.length*3.5+5)" y="-10" :width="Math.max(40,label.length*7+10)" height="20" rx="6" fill="#101c29" :stroke="color"/>
  <text text-anchor="middle" y="4" :fill="color">{{label}}</text>
  <text v-if="traffic?.limited" y="-19" text-anchor="middle" fill="#ff6565" stroke="#101620" stroke-width="4" paint-order="stroke">−{{fmt(traffic.required-traffic.capacity)}}/min</text>
  <circle v-if="traffic?.manual" cx="0" cy="-10" r="3" :fill="color"/>
 </g>
</template>
<style scoped>
.belt-label{pointer-events:all;cursor:pointer;font-size:11px;font-weight:650}
.belt-label:hover rect{fill:#344356;stroke-width:2}
</style>
