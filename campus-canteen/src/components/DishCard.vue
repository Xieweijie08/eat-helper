<template>
  <RippleButton class="dish" :class="{ compact }" @click="$emit('open')">
    <image v-if="dish.image" class="dish-image" :src="dish.image" mode="aspectFill" />
    <image v-else class="dish-image dish-art" :class="dishTone(dish)" :src="dishArt(dish)" mode="aspectFit" lazy-load aria-hidden="true" />
    <text class="dish-name">{{ dish.name }}</text>
    <text v-if="dishLabels(dish).length" class="dish-type">{{ dishLabels(dish).slice(1, 3).join(' · ') || dish.category }}</text>
    <text v-if="dishPortions(dish).length" class="price portion-price">{{ dishPriceText(dish) }}</text>
    <text v-else-if="dish.price != null" class="price"><text class="currency">¥</text>{{ dish.price }}</text>
    <text v-else class="dish-type">价格待补</text>
  </RippleButton>
</template>

<script setup>
import { dishArt, dishTone } from '../data/dishArt.js'
import { dishLabels, dishPortions, dishPriceText } from '../data/canteen.js'
import RippleButton from './RippleButton.vue'

defineProps({ dish: { type: Object, required: true }, compact: Boolean })
defineEmits(['open'])
</script>

<style scoped>
.dish {
  display: block;
  flex: 0 0 auto;
  width: 25vw;
  max-width: 117px;
  text-align: left;
  color: var(--ink);
}
.dish-image { display: block; width: 100%; height: 25vw; max-height: 117px; border-radius: 9px; background: var(--image-bg); }
.dish-name, .dish-type, .price { display: block; }
.dish-name { margin-top: 5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-weight: 700; }
.dish-type { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-size: 11px; line-height: 1.55; }
.price { margin-top: 3px; color: var(--price-ink); font-size: 17px; font-weight: 800; line-height: 1.1; }
.portion-price { font-size: 10px; line-height: 1.35; white-space: normal; }
.currency { margin-right: 1px; font-size: 13px; }
.dish.compact { width: 20vw; max-width: 82px; }
.compact .dish-image { height: 20vw; max-height: 82px; }
.compact .dish-name { font-size: 12px; }
@media (min-width: 700px) {
  .dish { width: 16vw; max-width: 168px; }
  .dish-image { height: 16vw; max-height: 168px; }
  .dish.compact { width: 11vw; max-width: 112px; }
  .compact .dish-image { height: 11vw; max-height: 112px; }
}
.dish .dish-art { background: var(--food-bg); padding: 5%; border-radius: 14px; }
</style>
