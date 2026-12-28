import type {Progress,Route,Entry} from './account'
import {dimension,transport} from './model.ts'
import {hasStep,transportStep} from './progress.ts'
import stacks from './stacks.json' with {type:'json'}

// Planning assumptions, not speed limits. Minutes include both terminal stops.
const estimates={
 truck:{speed:45,factor:1.35,stops:60},
 train:{speed:75,factor:1.2,stops:60},
 drone:{speed:120,factor:1,stops:90}
}
export function travel(r:Route,sites:Entry[]){
 const a=sites.find(f=>f.id===r.source)?.pin,b=sites.find(f=>f.id===r.target)?.pin
 const distance=a&&b?Math.hypot(a.x-b.x,a.y-b.y)/100:null
 const defaults=r.mode==='truck'||r.mode==='train'||r.mode==='drone'?estimates[r.mode]:null
 const estimate=defaults&&distance!==null&&distance>0?
  2*distance*defaults.factor/1000/defaults.speed*60+defaults.stops/60:null
 const sample=r.mode==='drone'?r.droneTime:undefined
 const measured=r.tracked?.mode===r.mode?r.tracked?.seconds:undefined
 const minutes=measured?measured/60:sample?sample.seconds/60:r.minutes??estimate
 return {distance,defaults,estimate,minutes,sample,source:measured?'FRM-gemiddelde':sample?'FRM':r.minutes?'Handmatig':estimate?'Kaartschatting':'Onbekend'}
}
export function freight(r:Route,required:number,progress:Progress,sites:Entry[]=[]){
 const timing=travel(r,sites)
 const spec=transport(r.item),fluid=spec.fluid
 const mode=r.mode??'auto'
 const vehicle=mode==='truck'||mode==='train'||mode==='drone'
 const count=vehicle?r.vehicles??1:r.lanes??1
 const stack=(stacks as Record<string,number>)[r.item]
 const slots=mode==='train'?32:mode==='truck'?48:9
 const wagons=mode==='train'?r.wagons??1:1
 const cargo=(fluid?(mode==='train'?2400:3200):slots*stack)*wagons
 const step=mode==='train'?'6-2':mode==='truck'?'5-3':'8-1'
 const label=mode==='train'?'Trein':mode==='truck'?(fluid?'Tankwagen':'Vrachtwagen'):'Drone'
 if(vehicle){
  const valid=!(fluid&&mode==='drone')&&Number.isFinite(cargo)
  const perVehicle=timing.minutes&&timing.minutes>0&&valid?cargo/timing.minutes:null
  const capacity=perVehicle===null?null:Math.min(count*perVehicle,r.station??Infinity)
  return {timing,name:(count>1?count+'× ':'')+label,capacity,required,vehicle,count,cargo,stack,slots,wagons,
   locked:!hasStep(progress,step),stationLimited:r.station!==undefined&&r.station<required-1e-6,
   needed:perVehicle?Math.ceil(required/perVehicle-1e-9):0,limited:(capacity??r.station??Infinity)<required-1e-6}
 }
 const auto=mode==='auto'
 const belt=dimension({id:r.id,source:r.source,target:r.target,data:{item:r.item,tier:auto?0:r.tier??1,lanes:count}},required,progress)
 return {timing,name:(belt.lanes>1?belt.lanes+'× ':'')+(fluid?'Leiding':'Band')+' Mk.'+belt.tier,capacity:belt.capacity,required,vehicle,count:belt.lanes,cargo:0,stack,slots,wagons,
  locked:!hasStep(progress,transportStep(fluid,belt.tier)),stationLimited:false,
  needed:Math.ceil(required/spec.rates[belt.tier-1]-1e-9),limited:belt.limited}
}
