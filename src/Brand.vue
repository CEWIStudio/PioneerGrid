<script setup lang="ts">
import {tr} from "./i18n"
defineProps<{hero?:boolean}>()
</script>
<template>
 <div :class="hero?'identity':'brand'" :title="'PioneerGrid · '+tr('Plan, bouw en beheer je wereld')">
  <img src="/pioneergrid.png" alt="">
  <div><strong>Pioneer<em>Grid</em></strong><small v-if="hero">{{tr('Plan, bouw en beheer je wereld')}}</small></div>
 </div>
</template>
<style scoped>
img{width:39px;height:39px;object-fit:contain;filter:drop-shadow(0 3px 4px #0007)}
strong{font-weight:760;letter-spacing:-.04em;color:#fff;line-height:1.04}
em{color:#ffb24c;font-style:normal}
.identity img{width:clamp(54px,5vw,86px);height:auto}
.identity strong{font-size:clamp(26px,2.4vw,44px)}
.identity small{display:block;color:#f0f5ff;letter-spacing:.015em;font-size:clamp(12px,1vw,16px);font-weight:500;margin-top:5px}
@media(max-height:700px){.identity img{width:48px}.identity strong{font-size:24px}}
</style>
