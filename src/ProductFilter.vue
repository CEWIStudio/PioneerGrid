<script setup lang="ts">
import {computed} from 'vue'
import type {Widget} from './account'
const props=defineProps<{widget:Widget,partial?:boolean,data?:{
 products:{name:string,made:number,max:number,used:number,stock:number}[],
 types:{name:string,count:number,active:number,paused:number,power:number}[]
}}>()
const tab=computed(()=>props.widget.tab||'Producten')
const query=computed(()=>props.widget.query||'')
const balance=computed(()=>props.widget.balance||'Alles')
const matches=(name:string)=>name.toLowerCase().includes(query.value.toLowerCase().trim())
const products=computed(()=>props.data?.products.filter(p=>matches(p.name)&&(tab.value==='Opslag'?p.stock:p.max||p.made||p.used)).sort((a,b)=>a.name.localeCompare(b.name))??[])
const filters=['Alles','Tekort','In balans','Overschot']
function state(p:{made:number,used:number}){
 const delta=Math.round((p.made-p.used)*100)
 return delta<0?'Tekort':delta>0?'Overschot':'In balans'
}
const visible=computed(()=>products.value.filter(p=>props.partial||balance.value==='Alles'||state(p)===balance.value)
 .sort((a,b)=>props.partial?0:filters.indexOf(state(a))-filters.indexOf(state(b))))
const types=computed(()=>props.data?.types.filter(t=>matches(t.name))??[])
</script>
<template>
 <slot :tab="tab" :query="query" :balance="balance" :products="products" :types="types" :visible="visible" :state="state" :filters="filters"/>
</template>
