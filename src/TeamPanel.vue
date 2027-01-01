<script setup lang="ts">
import {messageText,tr} from "./i18n"
import {computed,ref} from 'vue'
import {UsersRound} from '@lucide/vue'
import {api,type World} from './account'
import {roleNames,type Member} from './collaboration'
const props=defineProps<{world?:World,user:string,roster:Member[],pending:boolean}>()
const emit=defineEmits<{refresh:[],personal:[w:World]}>()
const name=ref(''),role=ref<Member['role']>('editor'),busy=ref(false),error=ref('')
const owner=computed(()=>props.world?.owner??props.user)
const id=computed(()=>props.world?.sharedId??props.world?.id)
const manage=computed(()=>owner.value===props.user||props.world?.role==='admin')
const list=computed(()=>props.roster.filter(m=>props.world?m.owner===owner.value&&m.world===id.value:m.member===props.user&&!m.accepted))
async function send(action:string,m?:Member,newRole?:string){
 if(busy.value||props.pending)return
 if(['leave','remove'].includes(action)&&!confirm(action==='leave'?tr('Deze gedeelde wereld verlaten?'):messageText('Toegang of uitnodiging voor {name} intrekken?',{name:m?.member??''})))return
 busy.value=true
 error.value=''
 try{
  await api('team',{action,owner:m?.owner??owner.value,world:m?.world??id.value,member:m?.member??name.value.trim().toLowerCase(),role:newRole??(action==='invite'?role.value:undefined)})
  name.value=''
  emit('refresh')
 }catch(e){error.value=(e as Error).message}
 finally{busy.value=false}
}
</script>
<template>
 <div v-if="!world&&list.length" class="invites">
  <strong>{{tr('Uitnodigingen')}}</strong>
  <div v-for="m in list" :key="m.owner+m.world" class="line">
   <span>{{m.title}} · {{tr(roleNames[m.role])}}<small>{{tr('Van')}} {{m.owner}}</small></span>
   <button class="accent" :disabled="busy||pending" @click="send('accept',m)">{{tr('Accepteren')}}</button>
   <button :disabled="busy||pending" @click="send('decline',m)">{{tr('Weigeren')}}</button>
  </div>
 </div>
 <details v-if="world" class="team">
  <summary><UsersRound/>{{world.role?tr(roleNames[world.role])+' · '+owner:tr('Spelers uitnodigen')}} <span v-if="manage">· {{list.filter(m=>m.accepted).length}} {{tr('leden')}}</span></summary>
  <p>{{tr('Nieuwe fabrieken in deze wereld zijn gedeeld. Privé bouwen maakt een afzonderlijke wereld met een kopie van de huidige voortgang.')}}</p>
  <button @click="emit('personal',world)">{{tr('Privé bouwen')}}</button>
  <template v-if="manage">
   <p>{{tr('Kijkers zien de plannen, kaart en live FRM-gegevens inclusief inventarissen. Spelers mogen samen bouwen en routes aanpassen. Beheerders beheren ook de voortgang, fabrieken en spelers. Alleen de eigenaar kan beheerders aanwijzen en FRM instellen.')}}</p>
   <form @submit.prevent="send('invite')">
    <input required maxlength="32" pattern="[a-zA-Z0-9._\-]{3,32}" v-model="name" :aria-label="tr('Gebruikersnaam speler')" :placeholder="tr('PioneerGrid-gebruikersnaam')">
    <select v-model="role" :aria-label="tr('Rol voor uitnodiging')"><option value="viewer">{{tr('Kijker')}}</option><option value="editor">{{tr('Speler')}}</option><option v-if="owner===user" value="admin">{{tr('Beheerder')}}</option></select>
    <button class="accent" :disabled="pending||busy">{{tr('Uitnodigen')}}</button>
   </form>
  </template>
  <div class="line" v-for="m in list" :key="m.member">
   <span>{{m.member}} · {{m.accepted?tr('Lid'):tr('Uitgenodigd')}}</span>
   <template v-if="owner===user||manage&&m.role!=='admin'">
    <select :key="m.role" :aria-label="tr('Rol van ')+m.member" :disabled="pending||busy" :value="m.role" @change="send('role',m,($event.target as HTMLSelectElement).value)">
     <option value="viewer">{{tr('Kijker')}}</option><option value="editor">{{tr('Speler')}}</option><option v-if="owner===user" value="admin">{{tr('Beheerder')}}</option>
    </select>
    <button :disabled="pending||busy" @click="send('remove',m)">{{tr('Intrekken')}}</button>
   </template>
   <button v-if="m.member===user" :disabled="pending||busy" @click="send('leave',m)">{{tr('Verlaten')}}</button>
  </div>
 </details>
 <p v-if="error" role="alert">{{tr(error)}}</p>
</template>
<style scoped>
.team,.invites{background:#0e1723;border:1px solid #2b3a4d;padding:12px;border-radius:10px;font-size:13px;margin:6px 0 16px}
summary,form,.line{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
summary{cursor:pointer;color:var(--mint);font-weight:600}summary span{margin-left:auto}
p,small{color:#afc0d3;line-height:1.55}small{display:block}
input,.line span{flex:1;min-width:120px}.line{margin-top:10px}
button,input,select{margin:0;padding:8px;width:auto}button:disabled{opacity:.55}[role=alert]{color:#ff997a}
</style>
