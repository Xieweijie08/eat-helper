<template>
  <text class="ui-icon" aria-hidden="true">{{ glyphs[name] }}</text>
</template>

<script setup>
defineProps({ name: { type: String, required: true } })

const glyphs = {
  'arrow-up': '\ue6bd',
  'arrow-right': '\ue6bb',
  'arrow-down': '\ue6be',
  close: '\ue66c',
  search: '\ue654',
  heart: '\ue639',
  'heart-filled': '\ue641',
  'hand-up': '\ue63f',
  'hand-up-filled': '\ue63e',
  'hand-down': '\ue63d',
  'hand-down-filled': '\ue63c',
  menu: '\ue644',
  bars: '\ue627',
  shop: '\ue62f',
  person: '\ue699',
  palette: '\ue6cf',
  edit: '\ue67f',
  history: '\ue651',
  badge: '\ue6ab',
  pin: '\ue6ad',
  check: '\ue65c',
  plus: '\ue676',
  repeat: '\ue633'
}
</script>

<style>
@font-face {
  font-family: CanteenIcons;
  src: url('../static/icons/uniicons.ttf') format('truetype');
  font-display: block;
}
.ui-icon { display: inline-block; flex-shrink: 0; font-family: CanteenIcons; font-size: inherit; font-weight: normal; font-style: normal; line-height: 1; }
</style>
