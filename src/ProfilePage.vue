<script setup lang="ts">
import {tr,languageNames,defaultLanguage} from "./i18n"
import TeamPanel from './TeamPanel.vue'
import type {Member} from './collaboration'
import type {World} from './account'
import Brand from "./Brand.vue"
import FrmSettings from './FrmSettings.vue'
import {summary} from './progress'
import {computed,ref} from 'vue'
import {ArrowLeft,ArrowRight,Check,Factory,Globe2,LogOut,Plus,ShieldCheck,Trash2,UserRound} from '@lucide/vue'
import type {Profile} from './account'

const props=defineProps<{roster:Member[],online?:string,profile:Profile,username:string,pending:boolean,error:string,message:string}>()
const emit=defineEmits<{language:[value:import('./i18n').Language],personal:[world:World],remove:[world:World],refresh:[],rename:[name:string],open:[id:string],worlds:[],logout:[],retry:[]}>()
const name=computed(()=>props.profile.displayName||props.username)
const draft=ref(name.value)
const count=computed(()=>props.profile.worlds.reduce((sum,w)=>sum+w.items.length,0))
function save(){
 draft.value=draft.value.trim()
 if(draft.value)emit('rename',draft.value)
}
</script>
<template>
 <div class="account">
  <header>
   <Brand/>
   <button @click="emit('open',profile.active)"><ArrowLeft/>{{tr('Editor')}}</button>
   <button @click="emit('logout')"><LogOut/>{{tr('Uitloggen')}}</button>
  </header>
  <div class="content">
   <div class="banner">
    <div class="avatar">{{Array.from(name)[0]?.toUpperCase()}}</div>
    <div><b>{{tr('MIJN PROFIEL')}}</b><h1>{{name}}</h1>
     {{profile.worlds.length}} {{profile.worlds.length===1?tr('wereld'):tr('werelden')}} &nbsp; · &nbsp; {{count}} {{count===1?tr('fabriek'):tr('fabrieken')}}
    </div>
   </div>
   <p role="alert" v-if="message">{{tr(message)}}</p>
   <div class="columns">
    <div class="card">
     <h2><UserRound/>{{tr('Account')}}</h2>
     <small>{{tr('Gebruikersnaam voor inloggen')}}</small>
     <strong>{{username}}</strong>
     <label>{{tr('Taal')}}
      <select :value="profile.language??defaultLanguage" :aria-label="tr('Taal')" @change="emit('language',($event.target as HTMLSelectElement).value as import('./i18n').Language)">
       <option v-for="(label,code) in languageNames" :key="code" :value="code" :lang="code">{{label}}</option>
      </select>
     </label>
     <form @submit.prevent="save">
      <label>{{tr('Weergavenaam')}}<input v-model="draft" maxlength="32" required autocomplete="nickname"></label>
      <button class="accent" :disabled="!draft.trim()||draft.trim()===name"><Check/>{{tr('Naam opslaan')}}</button>
      <small role="status" v-if="!error">{{pending?tr('Opslaan…'):draft.trim()===name?tr('Opgeslagen'):tr('Nog niet opgeslagen')}}</small>
      <p v-else role="alert">{{tr(error)}}<button type="button" @click="emit('retry')">{{tr('Opnieuw opslaan')}}</button></p>
     </form>
     <div class="security"><ShieldCheck/>{{tr('MFA actief')}}<small>{{tr('Wachtwoord en authenticator')}}</small></div>
    </div>
    <div class="card">
     <h2><Globe2/>{{tr('Mijn werelden')}}<button @click="emit('worlds')"><Plus/>{{tr('Nieuwe wereld')}}</button></h2>
     <TeamPanel :roster="roster" :user="username" :pending="pending" @refresh="emit('refresh')"/>
     <div v-for="w in profile.worlds" :key="w.id">
     <button class="save" :class="{active:w.id===profile.active}" @click="emit('open',w.id)">
      <span><strong>{{w.name}}</strong><em v-if="w.role"> {{tr('· Gedeeld door')}} {{w.owner}}</em> <em v-if="online===w.id">{{tr('Online')}}</em> <em v-if="w.id===profile.active">{{tr('Actief')}}</em>
       <small>{{w.progress.tier<0?tr('Vrij plannen'):summary(w.progress,tr)}} · {{w.items.length}} {{w.items.length===1?tr('fabriek'):tr('fabrieken')}} · {{w.mapLayer===''?tr('Schema'):w.mapLayer==='gameLayer'?tr('Reliëf'):tr('Terrein')}}</small>
       <span class="sites">{{w.items.map(f=>f.name||tr('Naamloos')).join(' · ')}}</span>
      </span><ArrowRight/>
     </button>
     <TeamPanel :roster="roster" :user="username" :pending="pending" :world="w" @personal="emit('personal',$event)" @refresh="emit('refresh')"/>
     <FrmSettings v-if="!w.role" :world="w" :pending="pending" :error="error"/>
     <button v-if="!w.role && online!==w.id && profile.worlds.length>1" class="remove-world" :disabled="pending" :aria-label="tr('Wereld verwijderen')+' · '+w.name" @click="emit('remove',w)">
      <Trash2/>{{tr('Wereld verwijderen')}}
     </button>
     </div>
    </div>
   </div>
  </div>
 </div>
</template>
<style scoped>
label select{display:block;width:100%;margin:7px 0 16px}
.account{height:100dvh;overflow:auto;background:radial-gradient(ellipse at top,#1b2b3f,transparent 70%),#0c121b;overflow-wrap:anywhere}
header button:first-of-type{margin-left:auto}
.content{width:min(1050px,94%);margin:clamp(20px,6vh,80px) auto}
.banner,.card{border:1px solid #334051;border-radius:16px;background:#131d2b;padding:26px}
.banner{display:flex;align-items:center;gap:22px;padding:clamp(20px,4vw,48px);background:linear-gradient(90deg,#0c1421fc,#0c1421cf 36%,#0c142122),url(/miner.png) center 38%/cover}
.avatar{display:grid;place-items:center;flex:none;width:84px;aspect-ratio:1;border-radius:24px;color:#221c12;background:var(--amber);font-size:38px;font-weight:700}
.banner b{color:var(--amber);letter-spacing:2px;font-size:11px}
h1{font-size:clamp(24px,3vw,38px);margin:5px 0}
.columns{display:grid;grid-template-columns:320px 1fr;gap:20px;margin-top:20px;align-items:start}
.card{min-width:0}
h2{justify-content:flex-start;min-height:36px}
h2 svg,.save svg{color:var(--amber)}
h2 button{margin-left:auto;font-size:13px;font-weight:500}
form,.security{margin-top:22px;border-top:1px solid var(--line);padding-top:20px}
input{display:block;width:100%;margin:8px 0 14px;background:#0d1520}
form button{width:100%;justify-content:center;margin-bottom:8px}
button:disabled{opacity:.55;cursor:default}
.security{color:var(--mint)}
.security svg{vertical-align:middle;margin-right:8px}
.security small{margin:5px 0 0 25px}
.save{width:100%;text-align:left;padding:16px;justify-content:space-between;margin-top:12px}
.save.active{border-color:#47766f;background:#162c32}
.save em{color:var(--mint);font-size:12px;margin-left:8px}
.save small{margin:5px 0}
.remove-world{margin:5px 0 0 auto;color:#ffaf95;font-size:12px;background:transparent;border-color:transparent;padding:6px 9px}
.remove-world:hover{background:#ffaf9512;border-color:#ffaf9566}
.sites{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;color:#ccdae7}
p{color:var(--amber)}
@media(max-width:780px){.columns{grid-template-columns:1fr}.card{padding:16px}.avatar{width:52px;font-size:24px;border-radius:14px}.banner{gap:12px}}
</style>
