<script setup lang="ts">
import {tr} from "./i18n"
import {Activity,Workflow} from '@lucide/vue'
defineProps<{dashboard?:boolean,recording?:boolean}>()
defineEmits<{planner:[],monitor:[]}>()
</script>
<template>
 <nav class="modes" :aria-label="tr('Weergave')">
  <button :aria-label="tr('Planner')" :title="tr('Planner')" :aria-pressed="!dashboard" @click="$emit('planner')"><Workflow/><span>{{tr('Planner')}}</span></button>
  <button :aria-label="tr('Productiedashboard')" :title="tr('Productiedashboard')" :aria-pressed="!!dashboard" @click="$emit('monitor')"><Activity/><span>{{tr('Productiedashboard')}}</span><i v-if="recording" :title="tr('Trendregistratie ingeschakeld')"/></button>
 </nav>
</template>
<style scoped>
.modes{display:flex;flex:none;padding:3px;border:1px solid #314153;border-radius:11px;background:#0b131e;gap:3px}
.modes button{background:transparent;border:0;color:#abbaCF;font-weight:600;white-space:nowrap;font-size:13px;padding:8px 11px}
.modes button:hover{background:#243344}
.modes button[aria-pressed=true]{background:#354054;color:#fff}
.modes button[aria-pressed=true] svg{color:var(--amber)}
.modes svg{display:block}
.modes i{background:var(--mint);width:7px;height:7px;border-radius:50%}
@media(max-width:1380px){.modes button{padding:7px}.modes span{display:none}}
</style>
