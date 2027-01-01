<script setup lang="ts">
import {tr} from "./i18n"
import {computed,ref,watch} from 'vue'
import {Radio,ChevronDown,Check} from '@lucide/vue'
import {api,type World} from './account'
const props=defineProps<{world:World,pending:boolean,error:string}>()
const custom=ref(!!props.world.frm)
const ip=ref(props.world.frm?.ip??'')
const port=ref<number|string>(props.world.frm?.port??8080)
const endpoint=computed(()=>custom.value?{ip:ip.value.trim(),port:Number(port.value)}:undefined)
const dirty=computed(()=>endpoint.value?.ip!==props.world.frm?.ip||endpoint.value?.port!==props.world.frm?.port)
const valid=computed(()=>{
 if(!endpoint.value)return true
 const {ip,port}=endpoint.value
 const parts=ip.split('.')
 const [a,b]=parts.map(Number)
 return parts.length===4&&parts.every(x=>/^(0|[1-9]\d?\d?)$/.test(x)&&Number(x)<256)&&
 (a===10||a===192&&b===168||a===172&&b>=16&&b<=31||a===100&&b>=64&&b<=127)&&
 Number.isInteger(port)&&port>=1&&port<=65535
})
const busy=ref(false),session=ref(''),failure=ref(''),submitted=ref(false)
watch(endpoint,()=>{session.value=failure.value='';submitted.value=false})
async function test(){
 if(!valid.value||busy.value)return
 busy.value=true
 session.value=failure.value=''
 try{session.value=(await api('frm/test',{world:props.world.id,endpoint:endpoint.value})).session}
 catch(e){failure.value=(e as Error).message}
 finally{busy.value=false}
}
function save(){
 if(valid.value&&dirty.value&&!busy.value){
  for(const route of props.world.routes??[])route.tracked=undefined
  props.world.onlineId=undefined
  props.world.frm=endpoint.value
  submitted.value=true
 }
}
</script>
<template>
 <details class="settings">
  <summary><Radio/> FRM <span>{{world.frm?world.frm.ip+':'+world.frm.port:tr('Serverstandaard')}}</span><ChevronDown/></summary>
  <form @submit.prevent="save">
   <label>{{tr('Verbinding voor')}} {{world.name}}
    <select v-model="custom" :disabled="busy"><option :value="false">{{tr('Serverstandaard')}}</option><option :value="true">{{tr('Eigen IP-adres en poort')}}</option></select>
   </label>
   <div v-if="custom" class="fields">
    <label>{{tr('IP-adres game-pc')}}<input v-model="ip" :disabled="busy" required maxlength="15" placeholder="192.168.1.50" autocomplete="off"></label>
    <label>{{tr('Poort')}}<input v-model.number="port" :disabled="busy" type="number" min="1" max="65535" required></label>
   </div>
   <small v-if="custom&&!valid">{{tr('Gebruik een privé-IPv4-adres of een VPN-adres uit 100.64.0.0/10 en een poort van 1 t/m 65535.')}}</small>
   <small v-else>{{tr('Laad je wereld en typ')}} <code>/frm http start</code> {{tr('in de spelchat. De test loopt vanaf de PioneerGrid-server en wijzigt je save niet.')}}</small>
   <div class="buttons">
    <button type="button" :disabled="busy||!valid||pending" @click="test"><Radio/>{{busy?tr('Testen…'):tr('Verbinding testen')}}</button>
    <button class="accent" :disabled="busy||!valid||!dirty" type="submit"><Check/>{{tr('FRM opslaan')}}</button>
   </div>
   <div v-if="session" role="status">{{tr('Verbonden met spelsessie “')}}{{session}}”</div>
   <small v-if="failure" role="alert">{{tr(failure)}}</small>
   <small v-if="dirty">{{tr('Nog niet opgeslagen. Wijzigen van de FRM-bron stopt de ritregistratie en ontkoppelt treinen en vrachtwagens bij deze save.')}}</small>
   <small v-else-if="submitted" role="status">{{tr(error)||(pending?tr('Opslaan…'):tr('FRM-instellingen opgeslagen'))}}</small>
  </form>
 </details>
</template>
<style scoped>
.settings{background:#101923;border-radius:8px;margin-top:4px}
summary,.buttons{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
summary{padding:10px 15px;cursor:pointer;font-size:13px;font-weight:600;color:var(--mint)}
summary span{color:#c1cedc;font-weight:400}summary svg:last-child{margin-left:auto}
details[open] summary svg:last-child{transform:rotate(180deg)}
form{padding:14px;display:grid;gap:12px;border-top:1px solid var(--line);font-size:13px}
.fields{display:grid;grid-template-columns:minmax(0,1fr) 100px;gap:12px}
select,input{display:block;width:100%;margin-top:6px}
button:disabled{opacity:.5;cursor:default}
[role=status],code{color:var(--mint)}[role=alert]{color:#ff998b}
</style>
