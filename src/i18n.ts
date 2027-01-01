import {ref,watch,watchEffect} from 'vue'
import messages from './translations.json'
export type Language='nl'|'en'|'de'|'es'
const languages:Language[]=['nl','en','de','es']
export const defaultLanguage:Language='en'
export const languageNames:Record<Language,string>={en:'English',nl:'Nederlands',de:'Deutsch',es:'Español'}
// The old browser setting also cached the last signed-in user's profile language.
const loginKey='pioneergrid.loginLanguage'
export const loginLanguage=ref<Language>(defaultLanguage)
try{
 const saved=localStorage.getItem(loginKey) as Language
 if(languages.includes(saved))loginLanguage.value=saved
}catch{}
watch(loginLanguage,value=>{
 try{localStorage.setItem(loginKey,value)}catch{}
},{flush:'sync'})
export const language=ref<Language>(loginLanguage.value)
export function tr(key?:string|number|null){
 if(typeof key==="number")return String(key)
 if(!key)return ''
 const text=messages[key.trim() as keyof typeof messages]?.[languages.indexOf(language.value)-1]
 return text?key.replace(key.trim(),()=>text):key
}
// Substitute values after translation so names are never interpreted as dictionary keys.
export function messageText(key:string, values:Record<string,string|number>){
 return tr(key).replace(/\{(\w+)\}/g,(token,id:string)=>Object.hasOwn(values,id)?String(values[id]):token)
}
export function transportLabel(label?:string){
 return label?.replace(/^(?:(\d+× ))?(Band|Leiding|Trein|Tankwagen|Vrachtwagen|Drone)(?= Mk\.|$)/,(_,count,mode)=>(count??'')+tr(mode))??''
}
watchEffect(()=>{
 document.documentElement.lang=language.value
 document.title='PioneerGrid · '+tr('Plan, bouw en beheer je wereld')
})
