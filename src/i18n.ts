import {ref,watchEffect} from 'vue'
import messages from './translations.json'
export type Language='nl'|'en'|'de'|'es'
const languages:Language[]=['nl','en','de','es']
export const language=ref<Language>('nl')
try{
 const saved=localStorage.getItem('pioneergrid.language') as Language
 if(languages.includes(saved))language.value=saved
}catch{}
export function tr(key?:string|number|null){
 if(typeof key==="number")return String(key)
 if(!key)return ''
 const text=messages[key.trim() as keyof typeof messages]?.[languages.indexOf(language.value)-1]
 return text?key.replace(key.trim(),text):key
}
watchEffect(()=>{
 document.documentElement.lang=language.value
 document.title='PioneerGrid · '+tr('Plan, bouw en beheer je wereld')
 try{localStorage.setItem('pioneergrid.language',language.value)}catch{}
})
