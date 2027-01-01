<script setup lang="ts">
import {messageText,transportLabel,tr,language} from "./i18n"
import JourneyPanel from './JourneyPanel.vue'
import {computed,ref} from 'vue'
import {api,type World,type DroneTime} from './account'
import type {Route} from './account'
import {fmt,transport} from './model'
import type {freight} from './freight'
const props=defineProps<{route:Route,world:World,trip:ReturnType<typeof freight>}>()
defineEmits<{map:[id:string]}>()
const timing=computed(()=>props.trip.timing)
const stations=ref<DroneTime[]>([]),busy=ref(false),message=ref('')
async function loadTimes(){
 busy.value=true
 stations.value=[]
 message.value=''
 try{
  const result=await api('drone-times',undefined,'GET',props.world)
  stations.value=result.trips
  message.value=result.trips.length?messageText('Kies de dronehaven in {session}',{session:result.session}):messageText('Geen gemeten retourtijden in {session}. Laat de drone eerst enkele ritten maken.',{session:result.session})
 }catch(e){message.value=(e as Error).message}
 finally{busy.value=false}
}
function adopt(s:DroneTime){
 props.route.minutes=undefined
 props.route.droneTime=s
 stations.value=[]
 message.value=''
}
const spec=computed(()=>transport(props.route.item))
function numberField(e:Event,key:'lanes'|'vehicles'|'minutes'|'wagons'|'station'){
 const el=e.target as HTMLInputElement
 if(key==='minutes'&&el.validity.valid){props.route.droneTime=undefined;props.route.tracked=undefined}
 const optional=key==='minutes'||key==='station'
 if(el.validity.valid&&(el.value||optional))props.route[key]=el.value?el.valueAsNumber:undefined
 else el.value=String(props.route[key]??(optional?'':1))
}
</script>
<template>
 <div class="freight">
 <label>{{tr('Vervoer')}}
 <select :aria-label="tr('Vervoer')" :value="route.mode??'auto'" @change="route.mode=($event.target as HTMLSelectElement).value as Route['mode']">
 <option value="auto">{{tr('Automatisch ·')}} {{tr(spec.name)}}</option>
 <option value="belt">{{tr(spec.name)}}</option>
 <option value="truck">{{spec.fluid?tr('Tankwagen'):tr('Vrachtwagen')}}</option>
 <option value="train">{{tr('Trein')}}</option>
 <option v-if="!spec.fluid" value="drone">{{tr('Drone')}}</option>
 </select></label>
 <template v-if="route.mode==='belt'">
 <label>{{tr('Type')}}<select :value="route.tier??1" @change="route.tier=Number(($event.target as HTMLSelectElement).value)">
 <option v-for="(v,i) in spec.rates" :key="i" :value="i+1">Mk.{{i+1}} · {{fmt(v)}} {{tr(spec.unit)}}</option>
 </select></label>
 <label>{{tr('Parallelle')}} {{spec.fluid?tr('leidingen'):tr('banden')}}<input type="number" min="1" max="9999" :value="route.lanes??1" @change="numberField($event,'lanes')"></label>
 </template>
 <template v-if="trip.vehicle">
 <label>{{tr('Aantal')}} {{route.mode==='train'?tr('treinen'):route.mode==='drone'?'drones':tr('wagens')}}<input type="number" min="1" max="999" :value="route.vehicles??1" @change="numberField($event,'vehicles')"></label>
 <label v-if="route.mode==='train'">{{tr('Wagons per trein voor dit product')}}<input type="number" min="1" max="999" :value="route.wagons??1" @change="numberField($event,'wagons')"></label>
 <div class="journey">
 <strong>{{tr(timing.source)}} · {{timing.minutes?fmt(timing.minutes)+' min':tr('geen retourtijd')}}</strong>
 <small v-if="timing.distance!==null">{{fmt(Math.round(timing.distance))}} {{tr('m hemelsbreed')}}</small>
 <small v-if="timing.sample">{{timing.sample.station}} → {{timing.sample.destination}} · {{timing.sample.session}} {{tr('· opgehaald')}} {{new Date(timing.sample.at).toLocaleString(language)}}</small>
 <small v-if="timing.estimate&&timing.defaults">{{tr('Kaartschatting')}} {{fmt(timing.estimate)}} {{tr('min bij')}} {{timing.defaults.speed}} {{tr('km/u,')}} {{fmt(timing.defaults.factor)}}{{tr('× de afstand en')}} {{timing.defaults.stops}} {{tr('s voor beide stops.')}}</small>
 <small v-else>{{tr('Plaats beide fabrieken op verschillende plekken op de wereldkaart voor een schatting.')}}</small>
 <template v-for="f in world.items.filter(f=>f.id===route.source||f.id===route.target)" :key="f.id">
 <button v-if="!f.pin||timing.distance===0" @click="$emit('map',f.id)">{{f.pin?tr('Verplaats'):tr('Plaats')}} {{f.name}} {{tr('op kaart')}}</button>
 </template>
 <template v-if="route.mode==='train'||route.mode==='truck'">
 <div v-if="route.tracked?.mode===route.mode">
 <small>{{route.tracked.name}} · {{route.tracked.stops.join(' → ')}}</small>
 <small v-if="route.tracked.at">{{route.tracked.count}} {{route.tracked.count===1?tr('rit'):tr('ritten')}} · {{new Date(route.tracked.at).toLocaleString(language)}}</small>
 <small v-else>{{tr('Gekoppeld · wacht op eerste volledige rit')}}</small>
 <button @click="route.tracked=undefined">{{tr('Voertuig loskoppelen')}}</button>
 </div>
 <details><summary>{{tr('Ritten meten via FRM')}}</summary><JourneyPanel :route="route"/></details>
 </template>
 <button v-if="timing.sample||route.minutes" @click="route.minutes=undefined;route.droneTime=undefined">{{tr('Automatisch via kaart')}}</button>
 <template v-if="route.mode==='drone'">
 <button :disabled="busy" @click="loadTimes">{{busy?tr('Ophalen…'):tr('Retourtijden uit FRM')}}</button>
 <small role="status">{{tr(message)}}</small>
 <button v-for="(s,i) in stations" :key="i" @click="adopt(s)">{{s.station}} → {{s.destination}} · {{fmt(s.seconds/60)}} min</button>
 </template>
 </div>
 <label>{{tr('Retourtijd in minuten · handmatig')}}<input type="number" min="0.01" step="any" :value="route.minutes" :placeholder="tr('Inclusief laden en lossen')" @change="numberField($event,'minutes')"></label>
 <small>{{tr('Per volle rit ·')}} {{fmt(trip.cargo)}} {{spec.fluid?'m³':tr('st')}}<template v-if="!spec.fluid"> ({{trip.slots*trip.wagons}} × {{trip.stack}})</template></small>
 <label>{{tr('Stationlimiet in')}} {{tr(spec.unit)}}<input type="number" min="0" step="any" :value="route.station" :placeholder="tr('Optioneel')" @change="numberField($event,'station')"></label>
 <small>{{tr('Gebruik de laagste doorvoer van beide stations, inclusief stilstand. Zonder limiet telt alleen het voertuig.')}}</small>
 </template>
 <div class="check" :class="{short:trip.limited}">
 <span>{{tr('Te vervoeren')}} <b>{{fmt(trip.required)}} {{tr(spec.unit)}}</b></span>
 <span>{{tr('Capaciteit')}} <b>{{trip.capacity===null?tr('Onbekend'):fmt(trip.capacity)+' '+tr(spec.unit)}}</b></span>
 <template v-if="trip.capacity===null">{{tr('Vul de retourtijd in.')}} {{trip.stationLimited?tr('Het station begrenst de aanvoer.'):tr('De voertuigcapaciteit telt nog niet mee.')}}</template>
 <template v-else-if="trip.limited">{{tr('Tekort')}} {{fmt(trip.required-trip.capacity)}} {{tr(spec.unit)}}.
 <template v-if="trip.stationLimited">{{tr('Verhoog de stationlimiet.')}}</template>
 <template v-else>{{tr('Minimaal')}} {{trip.needed}} × {{transportLabel(trip.name).replace(/^\d+× /,'')}} {{tr('nodig.')}}</template></template>
 <template v-else>{{trip.required?tr('Capaciteit voldoende'):tr('Geen geplande aanvoer')}}</template>
 </div>
 <small v-if="trip.locked" class="warn">{{tr('Nog niet vrijgespeeld in deze save.')}}</small>
 </div>
</template>
<style scoped>
.journey summary{cursor:pointer;color:var(--mint);padding:6px 0}
.journey{display:grid;gap:6px;padding:9px;background:#101b28;border-radius:8px;overflow-wrap:anywhere}.journey strong{color:#8ec8ff}.journey button{padding:7px;justify-content:center;white-space:normal}.journey small:empty{display:none}
.freight,.check{display:grid;gap:8px}.freight{margin-bottom:10px}input,select{width:100%;margin-top:4px;padding:8px;font-size:12px}
.check{padding:9px;background:#102c2b;color:var(--mint);border-radius:8px;font-variant-numeric:tabular-nums}
.check span{display:flex;justify-content:space-between;color:#cbd9ed;gap:4px;flex-wrap:wrap}
.check.short{background:#391e28;color:#ff998b}
</style>
