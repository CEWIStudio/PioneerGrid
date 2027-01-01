<script setup lang="ts">
import {shallowRef,computed,onMounted,onUnmounted,ref,watch} from 'vue'
import {Box,Maximize2,X,Layers} from '@lucide/vue'
import {api} from './account'
import {serverModel,type SharedModel,buildingKey,modelKey,savedKeys,recallModel,saveModel,forgetModel} from './modelLibrary'
import {decodeScene,type LiveFrame} from './liveScene'
import {renderer} from './renderFactory'
import {example,levels,floorAt,hue,hues,type Building3D,type Line3D,type Point3D,type Layout} from './factoryScene'
import {tr,language} from './i18n'
import {fmt,transport} from './model'
const props=defineProps<{frame?:LiveFrame,allSites?:Building3D[],sites:Building3D[],lines?:Line3D[],initial:string,session?:string,offline?:number,incomplete?:boolean,discovered:(p:Point3D)=>boolean}>()
const emit=defineEmits<{close:[]}>()
const dialog=ref<HTMLDialogElement>(),canvas=ref<HTMLCanvasElement>()
const demo=ref(false),gap=ref(0),floor=ref(-1),belts=ref(true),failed=ref(false)
const radius=ref(150),origin=ref(props.initial),selected=ref(props.initial)
const sample=example()
const layout=shallowRef<Layout>(),busy=ref(false),message=ref(''),showTiles=ref(true)
let worker:Worker|undefined
function loadSave(e:Event){
 const input=e.target as HTMLInputElement,file=input.files?.[0]
 if(!file)return
 input.value=''
 worker?.terminate()
 busy.value=true
 message.value=''
 worker=new Worker(new URL('./layout.worker.ts',import.meta.url),{type:'module'})
 function done(data?:Layout){
  worker?.terminate()
  busy.value=false
  if(!data?.sites?.length){message.value='Geen ondersteunde gebouwen gevonden of ongeldige save.';return}
  layout.value=data
  demo.value=false
  floor.value=-1
  const groups=new Map<string,Building3D[]>()
  for(const s of available.value){
   const cell=[Math.round(s.x/8000),Math.round(s.y/8000),Math.round(s.z!/1500)].join('/')
   if(!groups.has(cell))groups.set(cell,[])
   groups.get(cell)!.push(s)
  }
  const cluster=[...groups.values()].sort((a,b)=>b.length-a.length)[0]
  origin.value=available.value.find(s=>s.id===props.initial)?.id??cluster?.find(s=>s.mode==='factory')?.id??cluster?.[0]?.id??''
  radius.value=50
  selected.value=origin.value
 }
 worker.onmessage=e=>done(e.data)
 worker.onerror=()=>done()
 worker.postMessage(file)
}
const library=ref<string[]>([]),loading=ref(false),loaded=ref(new Map<string,string>())
const shared=ref<SharedModel[]>([]),admin=ref(false),unreachable=ref(false)
const versions=computed(()=>new Map(shared.value.map(m=>[m.name,m.version])))
const matches=computed(()=>new Set(buildings.value.map(buildingKey)))
const activeModels=computed(()=>library.value.filter(k=>matches.value.has(k)&&loaded.value.get(k)==='local'))
const storageError='Lokale modelopslag is niet beschikbaar.'
let timer=0,stopped=false,pending=false
async function restore(refresh=false){
 if(!view||stopped)return
 if(loading.value){pending=true;return}
 loading.value=true
 let changed=false
 try{
  if(refresh)try{
   const result=await api('models')
   shared.value=result.models
   admin.value=result.admin
   unreachable.value=false
  }catch{unreachable.value=true}
  for(const [key,version] of loaded.value){
   if(version!==(versions.value.get(key)??(library.value.includes(key)?'local':undefined))){
    view.removeModel(key)
    loaded.value.delete(key)
    changed=true
   }
  }
  for(const key of matches.value){
   if(stopped)break
   const version=versions.value.get(key)
   if(loaded.value.has(key)||(!version&&!library.value.includes(key)))continue
   try{
    const file=version?await serverModel(key,version,'GET'):await recallModel(key)
    if(!file||stopped)continue
    await view.loadModel(key,file)
    loaded.value.set(key,version??'local')
    changed=true
   }catch{message.value=version?'Gedeeld model laden mislukt.':storageError}
  }
  if(changed&&!stopped)draw()
 }finally{
  loading.value=false
  if(pending){pending=false;void restore()}
 }
}
async function publish(e?:Event,localKey?:string){
 if(!admin.value||loading.value||!view)return
 const input=e?.target as HTMLInputElement|undefined
 const files=Array.from(input?.files??[])
 if(input)input.value=''
 loading.value=true
 const seen=new Set<string>()
 let failed=false
 try{
  if(localKey){
   const file=await recallModel(localKey)
   if(!file)throw Error()
   files.push(file)
  }
  for(const file of files){
   if(stopped)break
   const key=localKey||modelKey(file.name),version=versions.value.get(key)??''
   if(!/^[a-z0-9]{1,100}$/.test(key)||seen.has(key)){failed=true;continue}
   if(version&&!confirm(tr('Gedeeld model voor iedereen vervangen?')+' '+key))continue
   seen.add(key)
   try{
    await view.loadModel(key,file,true)
    await serverModel(key,version,'PUT',file)
   }catch{failed=true}
  }
  message.value=failed?'Niet alle modellen zijn gedeeld. Controleer het GLB-bestand en de opslagruimte.':seen.size?'Modellen gedeeld':''
 }catch{message.value=storageError}
 finally{loading.value=false;void restore(true)}
}
async function unpublish(m:SharedModel){
 if(loading.value||!admin.value||!confirm(tr('Gedeeld model voor iedereen verwijderen?')+' '+m.name))return
 loading.value=true
 try{await serverModel(m.name,m.version,'DELETE');message.value=''}
 catch{message.value='Verwijderen mislukt.'}
 finally{loading.value=false;void restore(true)}
}
async function loadModel(e:Event,automatic=false){
 const el=e.target as HTMLInputElement,files=Array.from(el.files??[])
 el.value=''
 if(!files.length||!view||loading.value)return
 loading.value=true
 const seen=new Set<string>()
 let count=0,failedStorage=false
 for(const file of files){
  const key=automatic?modelKey(file.name):current.value&&buildingKey(current.value)
  if(!key||seen.has(key)||!file.name.toLowerCase().endsWith('.glb'))continue
  try{
   await view.loadModel(key,file,versions.value.has(key))
   if(!versions.value.has(key))loaded.value.set(key,'local')
   seen.add(key)
   count++
   try{
    await saveModel(key,file)
    if(!library.value.includes(key))library.value.push(key)
   }catch{failedStorage=true}
  }catch{continue}
 }
 message.value=failedStorage?storageError:!count?'Gebruik een zelfstandig GLB-bestand tot 64 MB.':count<files.length?'Sommige bestanden zijn ongeldig of dubbel.':'Model geladen'
 loading.value=false
 draw()
}
async function remove(key:string){
 if(loading.value)return
 try{
  loading.value=true
  await forgetModel(key)
  if(loaded.value.get(key)==='local'){view?.removeModel(key);loaded.value.delete(key)}
  library.value=library.value.filter(k=>k!==key)
  message.value=''
  draw()
 }catch{message.value=storageError}
 finally{loading.value=false}
}
const saved=computed(()=>demo.value?undefined:layout.value)
const live=computed(()=>!demo.value&&!saved.value&&props.frame?decodeScene(props.frame,props.allSites??props.sites):undefined)
const pipes=ref(true),walls=ref(true),extras=ref(true)
const structures=computed(()=>live.value?.parts.filter(p=>props.discovered({...p,z:p.z!}))??[])
const available=computed(()=>{
 if(demo.value)return sample.sites
 if(!saved.value){
  const sites=props.sites.map(s=>live.value?.machines.get(s.id)??s).filter(s=>s.z!==null&&props.discovered({...s,z:s.z!}))
  return sites.length?sites:structures.value
 }
 const statuses=new Map(props.sites.map(s=>[s.id,s]))
 return saved.value.sites.filter(s=>props.discovered({...s,z:s.z!})).map(s=>{
  const match=statuses.get(s.id)
  return saved.value?.session===props.session&&match&&Math.hypot(match.x-s.x,match.y-s.y,(match.z??Infinity)-s.z!)<5?{...match,...s}:s
 })
})
const anchor=computed(()=>available.value.find(s=>s.id===origin.value)??available.value[0])
const inside=(p:{x:number,y:number})=>anchor.value&&(!radius.value||Math.hypot(anchor.value.x-p.x,anchor.value.y-p.y)<=radius.value*100)
const area=computed(()=>available.value.filter(inside))
const floors=computed(()=>levels(area.value))
const visible=(z:number)=>floor.value<0||floorAt(z,floors.value)===floor.value
const visibleParts=computed(()=>structures.value.filter(p=>inside(p)&&visible(p.z!)&&
 (p.mode==='foundation'?showTiles.value:p.mode==='wall'?walls.value:extras.value)))
const buildings=computed(()=>[...area.value.filter(s=>!s.id.startsWith('part-')&&visible(s.z!)),...visibleParts.value])
const hideRoof=ref(true)
const tiles=computed(()=>{
 if(!showTiles.value||!saved.value||!buildings.value.length)return []
 const ceiling=buildings.value.reduce((max,b)=>Math.max(max,b.z!),-Infinity)+100
 return saved.value.tiles.filter(t=>{
  const top=t.z+t.height*50
  return inside(t)&&props.discovered(t)&&visible(top+5)&&(!hideRoof.value||top<=ceiling)
 })
})
const routes=computed(()=>!area.value.length?[]:(demo.value?sample.lines:saved.value?.lines??live.value?.lines??props.lines??[]).filter(l=>
 (l.pipe?pipes.value:belts.value)&&
 (l.path??[l.start,l.end]).every(p=>inside(p)&&(demo.value||props.discovered(p)))&&(visible(l.start.z)||visible(l.end.z))))
const current=computed(()=>buildings.value.find(s=>s.id===selected.value))
const line=computed(()=>routes.value.find(s=>s.id===selected.value))
const surface=computed(()=>current.value?.shape??line.value?.shape)
let view:ReturnType<typeof renderer>|undefined
function draw(reset=false){
 view?.update(buildings.value,routes.value,floors.value,gap.value,selected.value,reset,demo.value,tiles.value)
}
watch([demo,origin,radius,()=>saved.value?.session??props.session],()=>{floor.value=-1;selected.value=anchor.value?.id??''})
watch(floors,f=>{if(floor.value>=f.length)floor.value=-1})
watch([buildings,routes,gap,selected,tiles],(_,old)=>draw(!old[0]?.length&&!!buildings.value.length))
watch([demo,saved,origin,radius,floor,()=>saved.value?.session??props.session],()=>draw(true),{flush:'post'})
watch(matches,()=>void restore())
onMounted(()=>{
 dialog.value!.showModal()
 try{view=renderer(canvas.value!,id=>selected.value=id);draw(true)}
 catch(e){console.error(e);failed.value=true}
 loading.value=true
 savedKeys().then(keys=>{library.value=keys}).catch(()=>{message.value=storageError}).finally(()=>{loading.value=false;void restore(true)})
 timer=window.setInterval(()=>{if(!document.hidden&&!loading.value)void restore(true)},15000)
})
onUnmounted(()=>{stopped=true;clearInterval(timer);worker?.terminate();view?.dispose();dialog.value?.close()})
</script>
<template>
<Teleport to="body">
 <dialog class="scene" ref="dialog" @cancel.prevent="emit('close')" :aria-label="tr('Fabriek in 3D')">
  <div class="bar">
   <Box/><strong>{{tr('Fabriek in 3D')}}</strong>
   <span>{{demo?tr('Demo'):saved?saved.session+' · .sav':session}} · {{buildings.length}} {{tr(buildings.length===1?'gebouw':'gebouwen')}} · {{routes.length}} {{tr('Routes').toLowerCase()}}</span>
   <button :aria-pressed="demo" @click="demo=!demo">{{tr(demo?'Demo stoppen':'Demo')}}</button>
   <button @click="emit('close')"><X/>{{tr('Wereldkaart')}}</button>
  </div>
  <div class="body">
   <div class="settings">
    <section v-if="live" class="live">
     <strong>● LiveLink · {{visibleParts.length}} {{tr('Bouwdelen')}}</strong>
     <label><input type="checkbox" v-model="showTiles"> {{tr('Funderingen en trappen')}}</label>
     <label><input type="checkbox" v-model="walls"> {{tr('Muren en leuningen')}}</label>
     <label><input type="checkbox" v-model="extras"> {{tr('Overige bouwdelen')}}</label>
     <label><input type="checkbox" v-model="pipes"> {{tr('Leidingen')}} · {{routes.filter(l=>l.pipe).length}}</label>
     <small v-if="live.skipped">{{tr('Overgeslagen')}} · {{live.skipped}}</small>
    </section>
    <small v-else-if="!saved&&!demo&&!offline">{{tr('LiveLink niet beschikbaar')}}</small>
    <label class="upload">{{busy?tr('Laden…'):tr('.sav inladen')}}<input type="file" accept=".sav" :disabled="busy" @change="loadSave"></label>
    <button v-if="layout" @click="layout=undefined;demo=false;origin=initial">{{tr('Terug naar FRM')}}</button>
    <label v-if="saved"><input type="checkbox" v-model="showTiles"> {{tr('Funderingen')}} · {{tiles.length}}</label>
    <label v-if="saved&&showTiles"><input type="checkbox" v-model="hideRoof"> {{tr('Dak verbergen')}}</label>
    <small v-if="saved">{{tr('Lokale save')}} · {{saved.session===session&&!offline?'FRM':tr('Snapshot')}}</small>
    <details class="model-library shared">
     <summary>{{tr('Gedeelde modellen')}} · {{shared.length}}</summary>
     <small>{{tr('Voor alle ingelogde gebruikers. Gedeelde modellen hebben voorrang op lokale modellen.')}}</small>
     <small v-if="unreachable">{{tr('Bibliotheek niet bereikbaar.')}}</small>
     <label v-else-if="admin" class="upload">{{loading?tr('Laden…'):tr('GLB delen met iedereen')}}<input type="file" multiple accept=".glb" :disabled="loading" @change="publish($event)"></label>
     <div v-for="m in shared" :key="m.name">
      <span :class="{matched:matches.has(m.name)&&loaded.get(m.name)===m.version}">{{matches.has(m.name)&&loaded.get(m.name)===m.version?'✓ ':''}}{{m.name}}</span>
      <button v-if="admin" :disabled="loading" :aria-label="tr('Verwijderen')+' '+m.name" @click="unpublish(m)"><X/></button>
     </div>
    </details>
    <label class="upload">{{loading?tr('Laden…'):tr('GLB-modellen koppelen')}}<input type="file" multiple accept=".glb" :disabled="loading" @change="loadModel($event,true)"></label>
    <details class="model-library">
     <summary>{{tr('Lokale modellen')}} · {{activeModels.length}} / {{library.length}}</summary>
     <small>{{tr('Koppeling op bestandsnaam, bijvoorbeeld Smelter.glb of Build_MinerMk2_C.glb. Opgeslagen in deze browser voor alle profielen op dit adres.')}}</small>
     <div v-for="k in library" :key="k">
      <span :class="{matched:activeModels.includes(k)}">{{activeModels.includes(k)?'✓ ':''}}{{k}}</span>
      <button v-if="admin" :disabled="loading||unreachable" @click="publish(undefined,k)">{{tr('Delen')}}</button>
      <button :disabled="loading" :aria-label="tr('Verwijderen')+' '+k" @click="remove(k)"><X/></button>
     </div>
    </details>
    <small v-if="message">{{tr(message)}}</small>
    <strong>{{tr('Middelpunt')}}</strong>
    <select :aria-label="tr('Middelpunt')" :value="anchor?.id" @change="origin=($event.target as HTMLSelectElement).value">
     <option v-for="s in available" :key="s.id" :value="s.id">{{s.name}} · {{fmt(s.x/100)}}, {{fmt(s.y/100)}} m</option>
    </select>
    <select v-model="radius" :aria-label="tr('Straal')"><option v-for="r in [50,150,500,0]" :key="r" :value="r">{{r?tr('Straal')+' · '+r+' m':tr('Alles')}}</option></select>
    <strong><Layers/>{{tr('Verdiepingen')}}</strong>
    <select v-model="floor" :aria-label="tr('Verdiepingen')">
     <option :value="-1">{{tr('Alle verdiepingen')}}</option>
     <option v-for="(z,i) in floors" :key="z" :value="i">{{i+1}} · Z {{fmt(z/100)}} m</option>
    </select>
    <label>{{tr('Extra tussenruimte')}} · {{gap}} m<input type="range" min="0" max="40" v-model.number="gap" :disabled="floors.length<2||floor>=0"></label>
    <label><input type="checkbox" v-model="belts"> {{tr('Banden en liften')}} · {{routes.filter(l=>!l.pipe).length}}</label>
    <small v-if="!demo&&offline">{{tr('Laatste meting')}} · {{new Date(offline).toLocaleString(language)}}</small>
    <small v-if="!demo&&!saved&&!live&&(!lines||incomplete)">{{tr('Verbindingen of debieten deels onbekend')}}</small>
    <div class="legend"><span v-for="(color,name) in hues" :key="name" :style="{color}">● {{tr(name)}}</span></div>
    <small>{{tr('Modellen zijn schematisch tenzij je een GLB kiest. Zonder routepunten zijn banden recht.')}}</small>
   </div>
   <div class="stage">
    <canvas ref="canvas"/>
    <div class="tools"><button @click="view?.fit()"><Maximize2/>{{tr('Overzicht')}}</button><button @click="view?.fit(true)">{{tr('Bovenaanzicht')}}</button></div>
    <div class="empty" v-if="failed||!available.length">
     {{tr(failed?'3D vereist WebGL 2.':'Geen gebouwen met hoogte in deze selectie.')}}
     <small v-if="saved">{{tr('Controleer het verkende gebied op de wereldkaart.')}}</small>
     <button v-if="!failed&&!demo" @click="demo=true">{{tr('Demo starten')}}</button>
    </div>
    <div v-if="current||line" class="details">
     <button @click="selected=''" :aria-label="tr('Sluiten')"><X/></button>
     <template v-if="current">
      <strong>{{current.name}}</strong>
      <span v-if="!current.id.startsWith('part-')" :style="{color:hue(current)}">{{tr(current.state|| (current.mode==='storage'?'Opslag':'Status onbekend'))}} {{current.power==null?'':'· '+fmt(current.power)+' MW'}}</span>
      <small v-if="current.reason&&current.state==='Inactief'">{{tr(current.reason)}}</small>
      <span>{{current.recipe}}</span>
      <label class="upload">{{tr('GLB voor dit type')}}<input type="file" accept=".glb" :disabled="loading" @change="loadModel($event)"></label>
      <span v-for="p in current.made" :key="p.name">{{p.name}} · {{p.rate==null?'—':fmt(p.rate)+' '+tr(transport(p.name).unit)}}</span>
      <span v-for="p in current.cargo?.items" :key="p.name">{{p.name}} · {{fmt(p.amount)}}</span>
      <small>X {{fmt(current.x/100)}} · Y {{fmt(current.y/100)}} · Z {{fmt(current.z!/100)}} m</small>
     </template>
     <template v-else-if="line"><strong>{{tr(line.pipe?'Leiding':line.lift?'Lift':'Transportband')}}</strong><span v-if="!line.pipe">{{line.speed==null?'—':fmt(line.speed)+tr(' st/min')}}</span><small>{{line.id}}</small></template>
     <template v-if="surface">
      <small v-if="current">{{tr('Rotatie')}} · X {{fmt(surface.roll)}}° · Y {{fmt(surface.pitch)}}° · Z {{fmt(current.rotation??0)}}°</small>
      <span>{{surface.material||tr('Standaardmateriaal')}} {{surface.finish}}</span>
      <small><i v-for="(c,i) in [surface.primary,surface.secondary]" :key="i" v-show="c" :style="{background:c}"></i>{{surface.swatch}}</small>
     </template>
    </div>
    <small class="help">{{tr('Slepen om te draaien · Rechts slepen om te verschuiven · Scrollen om te zoomen')}}</small>
   </div>
  </div>
 </dialog>
</Teleport>
</template>
<style scoped>
.settings>*{flex-shrink:0}
.live label{display:flex;align-items:center;gap:6px;cursor:pointer}
.live input{accent-color:var(--mint);width:15px;height:15px;margin:0}
.live{display:grid;gap:8px;padding:12px;background:#162837;border:1px solid #335968;border-radius:10px}
.live strong{color:var(--mint);margin:0}.details i{display:inline-block;width:14px;height:14px;border:1px solid #ffffff66;border-radius:4px;margin-right:6px;vertical-align:middle}
.shared{border-block:1px solid #334458;padding:10px 0}
.shared .upload{display:block;margin-top:8px}
.model-library summary{cursor:pointer;color:var(--mint)}
.model-library div{display:flex;align-items:center;justify-content:space-between;overflow-wrap:anywhere;padding-top:5px}
.model-library button{padding:4px;flex-shrink:0}
.model-library .matched{color:var(--mint)}
.upload{position:relative;background:#1a293a;border:1px solid #536a7c;border-radius:8px;padding:8px;color:var(--mint);cursor:pointer}
.upload input{opacity:0;position:absolute;inset:0;width:100%;height:100%;cursor:pointer}
.upload:focus-within{outline:2px solid var(--mint)}
.scene{width:100%;height:100%;max-width:none;max-height:none;padding:0;border:0;margin:0;background:#0e1723;color:#edf4ff}
.scene[open]{display:flex;flex-direction:column}
.bar,.tools,.settings strong,.legend{display:flex;gap:9px;align-items:center}
.bar{padding:10px 18px;background:#151f2c;border-bottom:1px solid #334458;flex-wrap:wrap}
.bar>svg,.settings strong svg{color:var(--amber)}
.bar span{font-size:13px;color:var(--mint);margin-right:auto}
.body{display:flex;flex:1;min-height:0}
.settings{display:flex;flex-direction:column;gap:12px;padding:20px;width:255px;overflow:auto;background:#111b28;border-right:1px solid #344257}
.settings strong{margin-top:8px}.settings select{width:100%;text-overflow:ellipsis;flex-shrink:0}
input[type=range]{width:100%;accent-color:var(--amber);padding:0}
.legend{flex-wrap:wrap;font-size:12px;padding:14px 0;border-top:1px solid var(--line)}
.stage{flex:1;position:relative;min-width:0;background:radial-gradient(ellipse at 50% 30%,#25394b,#09101b)}
canvas{width:100%;height:100%;display:block;cursor:grab}canvas:active{cursor:grabbing}
.tools,.help,.empty,.details{position:absolute;background:#111d2bf0;border:1px solid #35495b;border-radius:12px;padding:10px}
.tools{left:16px;top:15px;padding:5px}
.help,.empty{left:50%;transform:translateX(-50%);bottom:14px;pointer-events:none}
.empty{bottom:45%;pointer-events:auto;padding:20px}.empty button{margin-top:12px}
.details{right:16px;bottom:60px;width:min(260px,90%);display:flex;flex-direction:column;gap:6px;padding:14px;max-height:50%;overflow:auto;overflow-wrap:anywhere}
.details button{position:absolute;top:8px;right:8px;padding:4px}.details strong{padding-right:28px}
small{line-height:1.55;color:#a9bdd2}
[aria-pressed=true]{color:var(--amber);border-color:currentColor}
@media(max-width:740px){.body{flex-direction:column}.settings{width:100%;height:25%;display:grid;grid-template-columns:1fr 1fr;padding:8px;gap:6px}.settings>*{min-width:0}.help{display:none}.bar{padding:6px}.bar span{display:none}.stage{min-height:0}}
</style>
