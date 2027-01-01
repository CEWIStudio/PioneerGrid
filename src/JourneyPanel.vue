<script setup lang="ts">
import {messageText,tr,language} from "./i18n"
import {inject,computed} from 'vue'
import {journeyKey} from './journeys'
import type {Route,VehicleTime} from './account'
import {fmt,transport} from './model'
const props=defineProps<{route?:Route}>()
const {data,busy,error,update,shared}=inject(journeyKey)!
const vehicles=computed(()=>data.value.vehicles.filter(v=>!props.route||v.mode===props.route.mode))
function link(v:VehicleTime){
 if(!props.route)return
 props.route.tracked={...v,next:undefined,steps:undefined}
 props.route.minutes=undefined
}
</script>
<template>
 <div class="journeys">
 <small v-if="shared">{{tr('De eigenaar beheert de ritregistratie.')}}</small>
 <button v-else class="toggle" :disabled="busy" @click="update(!data.enabled)">{{busy?tr('Even geduld…'):data.enabled?tr('Ritregistratie stoppen'):tr('Ritregistratie starten')}}</button>
 <small v-if="data.session">{{data.session}} · {{data.enabled?tr('Actief op de server'):tr('Gestopt')}}</small>
 <small>{{tr('Meet treinen en vrachtwagens elke 5 s, ook met de browser dicht. Gemiddelde over maximaal 20 volledige rondes.')}}</small>
 <small v-if="vehicles.length">{{tr('Doorvoer is een schatting uit afnames van de lading. Laden en lossen tussen twee metingen kan ontbreken.')}}</small>
 <small v-if="error||data.message" role="status" class="notice">{{error?tr(error):data.message==='Andere spelsessie actief. Wachten op '+data.session?messageText('Andere spelsessie actief. Wachten op {session}',{session:data.session??''}):tr(data.message)}}</small>
 <small v-if="route&&data.enabled&&!vehicles.length">{{tr('Nog geen geschikte voertuigen voor deze lijn.')}}</small>
 <div class="fleet" v-if="vehicles.length">
 <div v-for="v in vehicles" :key="v.vehicle" class="vehicle">
 <strong>{{v.mode==='train'?tr('Trein'):tr('Vrachtwagen')}} · {{v.name}} <small>{{v.id}}</small></strong>
 <small>{{v.stops.join(' → ')}}</small>
 <small v-if="v.next">{{tr('Volgende halte ·')}} {{v.next}} · {{v.steps==null?tr('Wacht op vertrek'):v.steps+' / '+v.stops.length+tr(' trajecten')}}</small>
 <small v-else>{{tr('Opgeslagen meting')}}</small>
 <b v-if="v.seconds">{{tr('Gem.')}} {{fmt(v.seconds/60)}} min · {{v.count}} {{v.count===1?tr('rit'):tr('ritten')}}</b>
 <template v-if="v.validTrips">
  <small>{{tr('Doorvoer ·')}} {{v.validTrips}} {{v.validTrips===1?tr('ronde'):tr('rondes')}} {{tr('met laadgegevens')}}</small>
  <strong v-for="f in v.flows" :key="f.name" class="flow">{{f.name}} · {{fmt(f.rate)}} {{tr(transport(f.name).unit)}}</strong>
  <small v-if="!v.flows?.length">{{tr('Geen afname gemeten')}}</small>
 </template>
 <small v-else>{{tr('Doorvoer ·')}} {{v.seconds?tr('Geen volledige laadgegevens'):tr('Wacht op de eerste ronde')}}</small>
 <small v-if="v.at&&v.last">{{tr('Laatste rit')}} {{fmt(v.last/60)}} min · {{new Date(v.at).toLocaleString(language)}}</small>
 <button v-if="route" :disabled="route.tracked?.vehicle===v.vehicle" @click="link(v)">{{route.tracked?.vehicle===v.vehicle?tr('Gekoppeld'):tr('Koppel aan lijn')}}</button>
 </div></div>
 </div>
</template>
<style scoped>
.journeys,.vehicle{display:grid;gap:6px;min-width:0;overflow-wrap:anywhere;font-size:13px}
.flow,.toggle,b{color:var(--mint)}.notice{color:var(--amber)}
.fleet{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:8px;max-height:360px;overflow:auto}
.vehicle{background:#152638;border:1px solid #35485c;border-radius:8px;padding:10px}
button{justify-content:center;white-space:normal}button:disabled{opacity:.6}
</style>
