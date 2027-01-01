<script setup lang="ts">
import {tr} from "./i18n"
import {computed,inject,ref} from 'vue'
import {Upload,FolderOpen,Radio} from '@lucide/vue'
import {syncKey} from './sync'
import {research,isEvent} from './unlocks'
import {selected} from './progress'
import type {Progress} from './account'
const props=defineProps<{progress:Progress,world:string}>()
const {preview,mode,active,status,error,busy,next,replace,canPick,begin,stop,confirm}=inject(syncKey)!
const showLive=ref(false)
const file=ref<HTMLInputElement>()
function pick(){
 const f=file.value?.files?.[0]
 if(!f)return
 file.value!.value=''
 showLive.value=false
 void begin('file',f)
}
function counts(p:Progress){
 const list=research.filter(s=>p.research?.includes(s.id))
 return [selected(p).length,list.filter(s=>!isEvent(s)).length,list.filter(isEvent).length,p.alts.length]
}
const rows=computed(()=>['HUB','MAM','FICSMAS','Alternatieven'].map((name,i)=>({name,old:counts(props.progress)[i],value:next.value?counts(next.value)[i]:0})))
</script>
<template>
 <div class="importer">
  <h2>{{tr('Spelvoortgang koppelen')}}</h2>
  <p>{{tr('Alleen vrijgaven worden overgenomen. Je fabrieken, kaart en originele save blijven intact.')}}</p>
  <div v-if="!busy&&!active&&!preview" class="sources">
   <input ref="file" hidden type="file" accept=".sav" :aria-label="tr('Satisfactory-save')" @change="pick">
   <button @click="file?.click()"><Upload/>{{tr('.sav inladen')}}</button>
   <button v-if="canPick" @click="showLive=false;begin('auto')"><FolderOpen/>{{tr('Autosaves volgen')}}</button>
   <button :aria-expanded="showLive" @click="showLive=!showLive"><Radio/>{{tr('Live via FRM')}}</button>
  </div>
  <div v-if="(showLive&&!(busy||preview||active))||mode==='live'&&(busy||preview||active||error)" class="frm" :class="{connected:mode==='live'&&(preview||active)&&!error}">
   <h3><Radio/> {{mode==='live'&&error?(error.startsWith('Andere spelsessie')?tr('Volgen gestopt'):tr('FRM niet bereikbaar of geen actieve wereld')):mode==='live'&&(preview||active)?tr('FRM verbonden'):tr('Live monitoring vereist FICSIT Remote Monitoring')}}</h3>
   <template v-if="!active&&!preview||error">
    <ol>
     <li>{{tr('Installeer of activeer')}} <b>FICSIT Remote Monitoring (FRM)</b> {{tr('in je actieve modprofiel.')}}</li>
     <li>{{tr('Start Satisfactory met mods en laad de wereld die je wilt koppelen.')}}</li>
     <li>{{tr('Typ')}} <code>/frm http start</code> {{tr('in de spelchat. De standaardpoort is')}} <b>8080</b>{{tr('. Stel het adres van je game-pc per wereld in via Mijn profiel → Mijn werelden → FRM.')}}</li>
    </ol>
    <a href="https://docs.ficsit.app/ficsitremotemonitoring/latest/webserver.html" target="_blank" rel="noopener noreferrer">{{tr('Handleiding van FRM ↗')}}</a>
    <button v-if="!busy&&!active&&!preview" @click="begin('live')">{{mode==='live'&&error?tr('Opnieuw proberen'):tr('Verbinding controleren')}}</button>
   </template>
   <small>{{tr('PioneerGrid controleert de sessie en vrijgaven elke 15 seconden. Bij een andere sessienaam stopt het volgen. Zonder mod kun je een .sav inladen of autosaves volgen.')}}</small>
  </div>
  <p v-if="busy" role="status">{{tr('Voortgang lezen…')}}</p>
  <p v-if="error" role="alert">{{tr(error)}}</p>
  <p v-if="active||status" role="status"><em v-if="active">{{mode==='auto'?tr('Autosaves'):tr('Live')}} · {{active}}</em> {{tr(status)}}</p>
  <div v-if="preview">
   <h3>{{preview.session}} → {{world}}</h3>
   <div class="comparison"><div v-for="r in rows" :key="r.name"><small>{{tr(r.name)}}</small>{{r.old}} → {{r.value}}</div></div>
   <label><input type="checkbox" v-model="replace"> {{tr('Bestaande voortgang eenmalig vervangen, ook als vinkjes verdwijnen')}}</label>
   <p>{{replace?tr('Je huidige selectie wordt vervangen.'):tr('Alleen nieuwe vrijgaven worden toegevoegd.')}} {{tr('Vrij plannen gaat uit.')}}</p>
   <button class="apply" @click="confirm">{{mode==='file'?tr('Voortgang toepassen'):tr('Toepassen en volgen')}}</button>
  </div>
  <button v-if="busy||preview||active" @click="stop">{{active?tr('Volgen stoppen'):tr('Annuleren')}}</button>
  <hr>
  <h3>{{tr('Zonder mod')}}</h3>
  <p>{{tr('Kies een .sav of selecteer in Edge of Chrome de map van je speler onder')}} <code>%LOCALAPPDATA%\FactoryGame\Saved\SaveGames</code>{{tr('. De nieuwste autosave bepaalt welke sessie je koppelt. Je browser leest het bestand lokaal.')}}</p>
  <small>{{tr('Volgen werkt zolang deze wereld openstaat in de editor of op de kaart. Na een herlaadbeurt moet je opnieuw koppelen. Automatische updates voegen alleen vrijgaven toe.')}}</small>
 </div>
</template>
<style scoped>
.importer{padding:24px;border:1px solid var(--line);border-radius:14px;background:#151f2c;overflow-wrap:anywhere}
.frm{margin:18px 0;padding:16px 20px;border-radius:12px;background:#1f2936;border-left:3px solid var(--amber)}
.frm.connected{border-color:var(--mint)}
.frm h3{display:flex;align-items:center;gap:8px;margin:0;font-size:16px}
.frm svg,.frm a,.frm code{color:var(--amber)}
.frm.connected svg{color:var(--mint)}
.frm button,.frm small{margin-top:14px}
.frm li{margin:7px 0}
.sources,.comparison{display:flex;flex-wrap:wrap;gap:12px}
.comparison>div{flex:1;background:#0d1621;border-radius:8px;padding:12px;font-size:18px}
p{color:#bbcadc;line-height:1.55}
p[role=alert]{color:var(--amber)}
label{display:block;margin:20px 0}
.apply{background:var(--mint);color:#091623;margin-bottom:12px;font-weight:600}
hr{margin:24px 0;border:0;border-top:1px solid var(--line)}
</style>
