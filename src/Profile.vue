<script setup lang="ts">
import {tr,language,loginLanguage,languageNames,defaultLanguage} from './i18n'
import TeamPanel from './TeamPanel.vue'
import {reconcile,copy,roleNames,type Member} from './collaboration'
import Brand from "./Brand.vue"
import {summary} from './progress'
import {computed,ref,watch,watchSyncEffect,onMounted,onUnmounted,nextTick} from 'vue'
import {ArrowRight,Plus,Globe2,LogOut,ShieldCheck,Check,Factory,UserRound} from '@lucide/vue'
import ProfilePage from './ProfilePage.vue'
import Workspace from './Workspace.vue'
import Cinematic from './Cinematic.vue'
import {fmt} from './model'
import {nextScene} from './scenes'
import {api,newWorld,entry,type Profile,type World} from './account'

type Step='loading'|'login'|'mfa'|'register'|'verify'|'backup'|'worlds'|'account'|'editor'
const backdrop=ref(nextScene(false))
const step=ref<Step>('loading')
const user=ref(''),password=ref(''),code=ref(''),message=ref(''),busy=ref(false)
const enrol=ref<{token:string,secret:string,qr:string}>()
const backup=ref<string[]>([])
const doc=ref<Profile>(),revision=ref(0)
const world=computed(()=>doc.value?.worlds.find(w=>w.id===doc.value?.active))
const title=ref(''),saveError=ref(''),pending=ref(false)
const legacy=ref(false)
const codeField=ref<HTMLInputElement>()
const recovery=ref(false)
function toggleRecovery(){
 recovery.value=!recovery.value
 code.value=message.value=''
 nextTick(()=>codeField.value?.focus())
}
try{legacy.value=!!(localStorage.getItem('pioneergrid.factories.v2')||localStorage.getItem('pioneergrid.editor.v1'))}catch{}
const labels={account:'Mijn profiel',loading:'Verbinden…',login:'Inloggen',mfa:'Tweede stap',register:'Profiel maken',verify:'Koppel je authenticator',backup:'Bewaar je herstelcodes',worlds:'Mijn werelden',editor:''}

let version=0,saved=0,writing=false,timer=0,expiry=0
const channel=new BroadcastChannel('pioneergrid.login')
watch(step,(value,previous)=>{
 if(value==='login' && ['loading','editor','worlds','account'].includes(previous))backdrop.value=nextScene(true)
})
const locked=ref('')
watchSyncEffect(()=>{
 language.value=doc.value&&!locked.value ? doc.value.language??defaultLanguage : loginLanguage.value
})
function lock(){
 if(!doc.value)return
 clearTimeout(timer)
 clearTimeout(expiry)
 locked.value=user.value
 change('login')
 message.value='Je sessie is beëindigd. Meld je opnieuw aan.'
}
channel.onmessage=lock
function restart(){location.reload()}
const roster=ref<Member[]>([]),remoteKey=ref(0),recoveryNotice=ref('')
let base:Profile={worlds:[],active:''},applying=false
function install(profile:Profile,rev:number){
 applying=true
 try{
  const prev=world.value
  const next=profile.worlds.find(w=>w.id===profile.active)
  if(prev&&prev.id===next?.id){
   if(prev.items.find(i=>i.id===prev.active)?.raw!==next.items.find(i=>i.id===next.active)?.raw||
      prev.role!==next.role||JSON.stringify(prev.items.map(i=>[i.id,i.grid]))!==JSON.stringify(next.items.map(i=>[i.id,i.grid])))remoteKey.value++
   for(const k of Object.keys(prev))if(!(k in next))Reflect.deleteProperty(prev,k)
   Object.assign(prev,next)
   profile.worlds[profile.worlds.indexOf(next)]=prev
  }
  doc.value=profile
  revision.value=rev
  if(!next&&step.value!=='worlds')change('worlds')
 }finally{applying=false}
}
let polling=false
async function refreshTeam(){
 if(!doc.value||locked.value||!['account','worlds','editor'].includes(step.value))return
 const who=user.value
 try{
  const list=await api('team')
  if(who===user.value)roster.value=list
 }catch{}
 await poll()
}
async function poll(){
 if(polling||!doc.value||locked.value||pending.value||writing||document.hidden)return
 const prev=doc.value
 polling=true
 try{
  const {revision:rev}=await api('revision')
  if(rev===revision.value)return
  const data=await api('profile')
  if(doc.value!==prev||pending.value||writing||data.revision<=revision.value||data.name!==user.value)return
  base=copy(data.doc??{worlds:[],active:''})
  install(copy(base),data.revision)
 }catch(e){if((e as {status?:number}).status===401&&prev===doc.value)lock()}
 finally{polling=false}
}
watch(step,v=>{if(v==='account'||v==='worlds')void refreshTeam()})
const invitations=computed(()=>roster.value.filter(m=>m.member===user.value&&!m.accepted).length)
let ticks=0
const updates=window.setInterval(()=>{
 if(!document.hidden)void (step.value==='account'||step.value==='worlds'||++ticks%4===0?refreshTeam():poll())
},4000)
function personal(w:World){
 const fresh=newWorld(w.name+tr(' · privé'))
 const first=entry(JSON.stringify({version:1,name:tr('Eigen fabriek'),nodes:[],edges:[]}))
 doc.value!.worlds.push({...fresh,privatePlan:true,progress:copy(w.progress),items:[first],active:first.id})
 open(fresh.id)
}
function schedule(){
 if(applying)return
 version++
 pending.value=true
 clearTimeout(timer)
 timer=window.setTimeout(flush,80)
}
async function flush(){
 if(writing||locked.value||!doc.value||!pending.value)return
 writing=true
 try{
  let retries=0
  while(saved<version){
   const current=version
   const snapshot=copy(doc.value)
   let response
   try{response=await api('profile',{name:user.value,revision:revision.value,doc:snapshot},'PUT')}
   catch(err){
    if((err as {status?:number}).status!==409||++retries>3)throw err
    const latest=await api('profile')
    if(latest.name!==user.value)throw Error('Meld je opnieuw aan.')
    const remote=latest.doc??{worlds:[],active:''}
    const {merged,conflict}=reconcile(base,doc.value,remote,tr(' · privé herstelkopie'))
    base=copy(remote)
    install(merged,latest.revision)
    if(conflict)recoveryNotice.value='Gelijktijdige wijziging of gewijzigde rechten. Je eigen versie staat onder Mijn werelden als privé herstelkopie.'
    if(!merged.worlds.length){saved=version;break}
    continue
   }
   base=snapshot
   revision.value=response.revision
   saved=current
  }
  saveError.value=''
  pending.value=false
 }catch(e){
  saveError.value=(e as Error).message
  if(saveError.value.startsWith('Sessie verlopen'))lock()
 }
 finally{writing=false}
}
function warn(e:BeforeUnloadEvent){
 if(pending.value){e.preventDefault();e.returnValue=true}
}
const stop=ref<()=>void>()
async function load(initial=false){
 try{
  const data=await api('profile')
  clearTimeout(expiry)
  expiry=window.setTimeout(lock,data.expiresIn)
  if(locked.value===data.name&&pending.value){
   locked.value=''
   step.value='worlds'
   await flush()
   return
  }
  locked.value=''
  stop.value?.()
  user.value=data.name
  revision.value=data.revision
  doc.value=data.doc||{worlds:[],active:'',language:loginLanguage.value}
  base=copy(doc.value!)
  stop.value=watch(doc,schedule,{deep:true,flush:'sync'})
  if(!doc.value!.worlds.length){
   const first=newWorld(tr('Eerste wereld'),false,tr('IJzerproductie'))
   doc.value!.worlds.push(first)
   doc.value!.active=first.id
  }
  step.value=world.value?'editor':'worlds'
  if(world.value)void refreshTeam()
 }catch(e){
  step.value='login'
  if(!initial||(e as Error).message!=='Sessie verlopen. Meld je opnieuw aan.')message.value='Geen verbinding met de profielserver.'
 }
}
onMounted(()=>{window.addEventListener('beforeunload',warn);load(true)})
onUnmounted(()=>{clearInterval(updates);clearTimeout(timer);clearTimeout(expiry);channel.close();window.removeEventListener('beforeunload',warn)})
function change(next:Step){
 message.value=''
 code.value=''
 password.value=''
 enrol.value=undefined
 recovery.value=false
 step.value=next
 if(next==='mfa'||next==='verify')nextTick(()=>codeField.value?.focus())
}
async function submit(){
 if(busy.value)return
 busy.value=true
 message.value=''
 try{
  const name=user.value.trim().toLowerCase()
  if(locked.value&&name!==locked.value)throw Error('Meld je aan met het oorspronkelijke profiel.')
  const data=step.value==='verify'
   ?await api('confirm',{token:enrol.value?.token,code:code.value.trim()})
   :step.value==='mfa'
    ?await api('mfa',{name,code:code.value.trim().toLowerCase()})
    :await api(step.value==='login'?'login':'enrol',{name,password:password.value})
  if(data.mfa){change('mfa');return}
  if(!data.qr)channel.postMessage('changed')
  change('loading')
  if(data.qr){enrol.value=data;step.value='verify'}
  else if(data.codes){backup.value=data.codes;step.value='backup'}
  else await load()
 }catch(e){
  if((e as Error).message.startsWith('Verificatie verlopen'))change('login')
  code.value=''
  message.value=(e as Error).message
 }finally{busy.value=false}
}
async function logout(){
 if(pending.value){
  await flush()
  if(pending.value&&!confirm(tr('Wijzigingen zijn nog niet opgeslagen. Toch uitloggen en deze wijzigingen verliezen?')))return
 }
 try{
  await api('logout',{})
  channel.postMessage('logout')
  clearTimeout(expiry)
  clearTimeout(timer)
  version=saved=0
  pending.value=false
  saveError.value=''
  stop.value?.()
  roster.value=[];recoveryNotice.value=''
  doc.value=undefined
  user.value=title.value=''
  change('login')
 }catch{message.value='Uitloggen mislukt. Controleer de verbinding.'}
}
const workspace=ref<InstanceType<typeof Workspace>>()
const online=ref('')
const detected=computed(()=>doc.value?.worlds.find(w=>w.id===online.value))
async function dashboard(){
 if(detected.value&&world.value!==detected.value){
  doc.value!.active=detected.value.id
  await nextTick()
 }
 workspace.value?.showDashboard()
}
watch(()=>doc.value&&world.value&&!world.value.role&&!world.value.privatePlan&&!locked.value&&['editor','account','worlds'].includes(step.value)
 ?JSON.stringify([user.value,world.value.frm??null]):'',(source,_,cleanup)=>{
 online.value=''
 if(!source)return
 let cancelled=false,timeout=0,started=''
 cleanup(()=>{cancelled=true;clearTimeout(timeout)})
 async function discover(){
  try{
   const from=world.value,profile=doc.value
   if(!from||!profile||pending.value)return
   const {identity,session}=await api('online',undefined,'GET',from)
   if(cancelled||pending.value||profile!==doc.value)return
   if(!identity){online.value='';started='';return}
   const sameSource=(w:typeof from)=>!w.role&&!w.privatePlan&&w.frm?.ip===from.frm?.ip&&w.frm?.port===from.frm?.port
   const name=session.trim()
   let target=profile.worlds.find(w=>w.onlineId===identity&&sameSource(w))
    ??profile.worlds.find(w=>!w.onlineId&&sameSource(w)&&w.name.toLowerCase()===name.toLowerCase())
   if(!target){
    let label=name,n=2
    while(profile.worlds.some(w=>w.name.toLowerCase()===label.toLowerCase()))label=name+' ('+(n++)+')'
    const first=entry(JSON.stringify({version:1,name:tr('Nieuwe fabriek'),nodes:[],edges:[]}))
    target={...newWorld(label),frm:from.frm&&{...from.frm},items:[first],active:first.id,onlineId:identity}
    profile.worlds.push(target)
   }else target.onlineId=identity
   if(pending.value)await flush()
   if(cancelled||pending.value)return
   online.value=target.id
   if(target.id!==world.value?.id&&workspace.value?.liveOpen())await dashboard()
   if(started!==target.id){
    await api('journeys',{enabled:true,identity},'POST',target)
    started=target.id
    if(!cancelled&&world.value?.id===target.id)workspace.value?.syncTrips()
   }
  }catch{if(!cancelled)online.value=''}
  finally{if(!cancelled)timeout=window.setTimeout(discover,pending.value?1200:12000)}
 }
 timeout=window.setTimeout(discover,500)
},{immediate:true})
function open(id:string){
 doc.value!.active=id
 title.value=''
 change('editor')
}
async function removeWorld(w:World){
 const profile=doc.value
 if(!profile||pending.value||writing||w.role||w.id===online.value||!profile.worlds.includes(w))return
 const next=detected.value??profile.worlds.find(other=>other.id!==w.id&&!other.role)??profile.worlds.find(other=>other.id!==w.id)
 if(!next||!confirm(`“${w.name}”\n\n${tr('Wereld met alle fabrieken en gedeelde toegang verwijderen? Je Satisfactory-save blijft behouden.')}`))return
 if(profile.active===w.id)profile.active=next.id
 profile.worlds=profile.worlds.filter(other=>other.id!==w.id)
 await flush()
 if(!pending.value)await refreshTeam()
}
function create(importLocal=false){
 const name=title.value.trim()||(importLocal?tr('Lokale wereld'):'')
 if(!name)return
 if(doc.value!.worlds.some(w=>w.name.toLowerCase()===name.toLowerCase())){
  message.value='Kies een unieke wereldnaam.'
  return
 }
 try{
  const w=newWorld(name,importLocal,tr('IJzerproductie'))
  doc.value!.worlds.push(w)
  open(w.id)
 }catch{message.value='Lokale wereld kon niet worden gelezen.'}
}
</script>
<template>
 <div class="notice-team" v-if="recoveryNotice">{{tr(recoveryNotice)}} <button @click="recoveryNotice=''">{{tr('Sluiten')}}</button></div>
 <Workspace :remote-key="remoteKey" ref="workspace" @dashboard="dashboard" v-if="step==='editor'&&world" :key="world.id+(world.role??'')" :world="world" :error="saveError" :status="pending?'Opslaan…':'Opgeslagen'" @menu="change('worlds')">
  <template #profile><button v-if="detected&&detected.id!==world?.id" class="profile-link" @click="open(detected.id)">{{tr('Online')}} · {{detected.name}}</button><button class="profile-link" :aria-label="tr('Mijn profiel')" :title="doc?.displayName||user" @click="change('account')"><UserRound/><span>{{tr('Mijn profiel')}}</span><b v-if="invitations" :title="tr('Uitnodigingen')">{{invitations}}</b></button></template>
 </Workspace>
 <ProfilePage :roster="roster" @refresh="refreshTeam" @personal="personal" @remove="removeWorld" :online="online" v-else-if="step==='account'&&doc&&world" :profile="doc" :username="user" :pending="pending" :error="saveError" :message="message" @language="doc.language=$event" @rename="doc.displayName=$event" @retry="flush" @open="open" @worlds="change('worlds')" @logout="logout"/>
 <div v-else class="gate">
  <Cinematic :key="backdrop.id" :backdrop="backdrop"/>
  <Brand hero/>
  <div class="station" :title="tr('Per machine bij 100% kloksnelheid')">
   <span>{{backdrop.number}} &nbsp; / &nbsp; {{tr(backdrop.label)}}</span>
   <strong>{{backdrop.recipe.machine}}</strong>
   <div>{{fmt(backdrop.rate)}} {{tr(backdrop.unit)}} &nbsp; · &nbsp; {{fmt(backdrop.recipe.mw)}} MW &nbsp; · &nbsp; {{tr('Tier')}} {{backdrop.recipe.tier}}</div>
  </div>
  <div class="panel">
   <div class="panel-top">
    <div class="eyebrow"><UserRound v-if="step==='worlds'"/><ShieldCheck v-else/>{{step==='worlds'?(doc?.displayName||user):tr('Beveiligd profiel')}}</div>
    <div v-if="step!=='worlds'&&step!=='loading'" class="login-language">
     <Globe2 aria-hidden="true"/>
     <select v-model="loginLanguage" :aria-label="tr('Taal')" :title="tr('Taal')">
      <option v-for="(label,code) in languageNames" :key="code" :value="code" :lang="code">{{label}}</option>
     </select>
    </div>
   </div>
   <h1>{{tr(labels[step])}}</h1>
   <template v-if="step==='worlds'&&doc">
    <button v-if="world" class="text-btn" @click="change('account')"><UserRound/>{{tr('Mijn profiel')}}</button>
    <TeamPanel :roster="roster" :user="user" :pending="pending" @refresh="refreshTeam"/>
    <div class="worlds">
     <button v-for="w in doc.worlds" :key="w.id" @click="open(w.id)">
      <Globe2/><span>{{w.name}}{{w.role?' · '+tr(roleNames[w.role])+tr(' bij ')+w.owner:''}}{{w.id===online?' · '+tr('Online'):''}}<small>{{w.items.length}} {{w.items.length===1?tr('fabriek'):tr('fabrieken')}} · {{w.progress.tier<0?tr('Vrij plannen'):summary(w.progress,tr)}}</small></span><ArrowRight/>
     </button>
    </div>
    <form @submit.prevent="create()">
     <label>{{tr('Nieuwe wereld')}}<input v-model="title" :placeholder="tr('Naam van je save')" required maxlength="54" pattern=".*\S.*"></label>
     <button class="accent"><Plus/>{{tr('Wereld maken')}}</button>
    </form>
    <details v-if="legacy"><summary>{{tr('Lokale fabrieken overnemen')}}</summary><p>{{tr('Kopieer de oude fabrieken en voortgang van deze browser naar je profiel. De lokale gegevens blijven op deze pc staan.')}}</p><button @click="create(true)">{{tr('Als wereld importeren')}}</button></details>
    <button class="text-btn" :disabled="writing" @click="logout"><LogOut/>{{tr('Uitloggen')}}</button>
    <button v-if="saveError" @click="flush">{{tr('Opnieuw opslaan')}}</button>
   </template>
   <template v-else-if="step==='backup'">
    <p>{{tr('Bewaar deze eenmalige codes in je wachtwoordmanager. Met je wachtwoord en één code kun je een nieuwe authenticator koppelen. Daarna vervallen alle oude codes.')}}</p>
    <div class="codes"><code v-for="c in backup" :key="c">{{c}}</code></div>
    <button class="accent" @click="backup=[];change('loading');load()"><Check/>{{tr('Ik heb de codes opgeslagen')}}</button>
   </template>
   <form v-else-if="step!=='loading'" :key="step" @submit.prevent="submit">
    <template v-if="step==='verify'&&enrol">
     <p>{{tr('Scan de QR-code met je authenticator-app. Vul de zescijferige code in om MFA te activeren.')}}</p>
     <img class="qr" :src="enrol.qr" :alt="tr('MFA QR-code')">
     <details><summary>{{tr('Handmatig koppelen')}}</summary><code>{{enrol.secret}}</code></details>
    </template>
    <p v-else-if="step==='mfa'">{{recovery?tr('Vul een herstelcode in om je authenticator opnieuw te koppelen.'):tr('Vul de zescijferige code uit je authenticator-app in.')}}<small>{{user}}</small></p>
    <template v-else>
     <label>{{step==='login'?tr('Gebruikersnaam'):tr('Profielnaam')}}<input v-model="user" :readonly="busy" required autocomplete="username" minlength="3" maxlength="32" pattern="[a-zA-Z0-9._\-]{3,32}" :placeholder="step==='login'?tr('Je gebruikersnaam'):tr('Je profielnaam')"></label>
     <label>{{tr('Wachtwoord')}}<input v-model="password" type="password" required minlength="15" maxlength="200" :autocomplete="step==='login'?'current-password':'new-password'" :placeholder="step==='login'?tr('Je wachtwoord'):tr('Minimaal 15 tekens')"></label>
    </template>
    <label v-if="step==='verify'||step==='mfa'">{{recovery?tr('Herstelcode'):tr('Authenticatorcode')}}<input ref="codeField" v-model="code" autocomplete="one-time-code" :inputmode="recovery?'text':'numeric'" required :placeholder="recovery?tr('20 tekens'):'000000'" :pattern="recovery?'[a-fA-F0-9]{20}':'[0-9]{6}'" :maxlength="recovery?20:6" :class="{otp:!recovery}"></label>
    <small v-if="step==='register'">{{tr('Gebruik 3–32 letters, cijfers, punten of streepjes voor je naam. In de volgende stap koppel je een authenticator-app.')}}</small>
    <button class="accent" :disabled="busy">{{busy?tr('Even geduld…'):step==='verify'?tr('Code bevestigen'):step==='login'?tr('Verder'):step==='mfa'?(recovery?tr('Herstelcode controleren'):tr('Inloggen')):tr('MFA instellen')}}<ArrowRight/></button>
    <button v-if="step==='mfa'" class="text-btn" type="button" :disabled="busy" @click="toggleRecovery">{{recovery?tr('Authenticatorcode gebruiken'):tr('Herstelcode gebruiken')}}</button>
    <button v-if="locked&&step==='login'" type="button" class="text-btn" @click="restart">{{tr('Ander profiel gebruiken')}}</button>
    <button v-else type="button" class="text-btn" :disabled="busy" @click="change(step==='login'?'register':'login')">{{step==='login'?tr('Nieuw profiel maken'):tr('Terug naar inloggen')}}</button>
   </form>
   <p role="alert" v-if="message||saveError">{{tr(message||saveError)}}</p>
  </div>
 </div>
</template>
<style scoped>
.notice-team{position:fixed;bottom:15px;left:50%;transform:translateX(-50%);background:#25384d;border:1px solid var(--amber);padding:12px;display:flex;align-items:center;gap:12px;z-index:5000}
.profile-link{flex-shrink:0;margin-right:4px}
.profile-link svg{color:var(--amber)}
@media(max-width:1150px){.profile-link span{display:none}.profile-link svg{display:block}}

.gate{position:relative;isolation:isolate;display:flex;align-items:center;justify-content:flex-end;min-height:100dvh;padding:54px clamp(28px,7vw,180px);overflow:hidden;background:#07131a}
.gate:before{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,transparent 37%,#030f1940 65%,#030e16a8),linear-gradient(0deg,#020b14b8,transparent 24%,transparent 84%,#00101a66)}
@media(max-height:740px) and (min-width:781px){.panel{max-height:calc(100dvh - 116px)}}
.identity,.station{position:absolute;left:4.5vw;text-shadow:0 2px 12px #0009}
.identity{top:5vh;display:flex;align-items:center;gap:7px;font-size:23px;font-weight:700;letter-spacing:-.7px}
.identity svg{background:var(--amber);color:#161920;width:39px;height:39px;padding:8px;border-radius:11px;margin-right:5px}
.station{bottom:6vh;color:#dce7ed;font-size:15px}
.station span,.eyebrow{font-weight:700;letter-spacing:2px;color:#ffbd69;font-size:11px;display:flex;align-items:center;gap:8px;text-transform:uppercase}
.station strong{display:block;font-size:clamp(28px,3vw,54px);letter-spacing:-.035em;color:white;margin:5px 0}
.panel{width:min(434px,100%);background:linear-gradient(140deg,#122434ed,#08121dec);border:1px solid #cce6ff33;border-radius:22px;box-shadow:0 20px 90px #0006;backdrop-filter:blur(19px);padding:clamp(24px,3vw,40px);max-height:calc(100dvh - 60px);overflow:auto;scrollbar-width:thin}
.panel-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
.eyebrow{overflow-wrap:anywhere;min-width:0}
.eyebrow svg,.login-language{flex-shrink:0}
.login-language{position:relative;margin-left:auto}
@media(max-width:440px){
 .panel-top .eyebrow{font-size:10px;letter-spacing:1px;line-height:1.55}
}
@media(max-width:350px){.panel-top{flex-wrap:wrap}}
.login-language svg{position:absolute;top:50%;left:10px;transform:translateY(-50%);width:15px;height:15px;color:var(--mint);pointer-events:none}
.login-language select{margin:0;width:auto;padding:8px 6px 8px 31px;font-size:13px;background-color:#101c2a}
.login-language select:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
.panel h1{font-size:32px;line-height:1.13;letter-spacing:-1px;margin:12px 0 25px;overflow-wrap:anywhere}
.panel form,.worlds{display:grid;gap:17px}
.panel label{display:grid;gap:8px;font-size:13px;font-weight:600}
.panel input,.panel button{width:100%;padding:14px;border-radius:10px;font-size:15px}
.panel input{background:#07121d99;border:1px solid #3c5163;font-weight:400}
.panel .otp{font:600 24px monospace;text-align:center;letter-spacing:.42em;padding-left:calc(14px + .42em)}
.panel input::placeholder{color:#8f9eae}
.panel button{justify-content:center}
.panel .accent{margin-top:5px}
.panel .text-btn{color:#ccddea;border:none;background:none;padding:6px;margin-top:8px;font-size:14px}
.panel .text-btn:hover{color:var(--amber)}
.panel p,.panel details{line-height:1.5;color:#c4d2e0;margin:9px 0}
.panel summary{cursor:pointer;color:var(--mint)}
.panel [role=alert]{color:#ffaf95}
.qr{width:100%;max-width:264px;height:auto;aspect-ratio:1;justify-self:center;padding:12px;background:white;border-radius:10px;filter:none;image-rendering:pixelated}
.codes{display:grid;grid-template-columns:repeat(auto-fit,minmax(141px,1fr));gap:12px;background:#07131d;padding:12px;margin:20px 0;font-size:12px}
.panel code{overflow-wrap:anywhere;user-select:all}
.worlds{max-height:32dvh;overflow:auto;gap:8px;margin-bottom:20px}
.worlds button{text-align:left;justify-content:start;overflow-wrap:anywhere}
.worlds svg{color:var(--mint)}
.worlds svg:last-child{margin-left:auto}
@media(max-width:780px){
 .gate{justify-content:center;padding:85px 15px 20px}
 .station{display:none}.identity{top:20px;left:22px}
 .panel{max-height:calc(100dvh - 110px)}
}
</style>
