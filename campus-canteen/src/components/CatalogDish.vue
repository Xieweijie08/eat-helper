<template>
  <view class="catalog-card" :class="{ compact }">
    <RippleButton class="catalog-main" @click="$emit('open')">
      <view class="catalog-visual" :class="[dishTone(dish), { illustrated: !dish.image }]">
        <image class="catalog-image" :src="dish.image || dishArt(dish)" :mode="dish.image ? 'aspectFill' : 'aspectFit'" lazy-load aria-hidden="true" />
      </view>
      <view class="catalog-copy">
        <text class="catalog-title">{{ dish.name }}</text>
        <view class="catalog-stall"><UiIcon name="pin" /><text>{{ stall.kind === 'category' ? stall.canteen : stall.name + ' · ' + stall.canteen }}</text></view>
        <view v-if="dishLabels(dish).length" class="catalog-tags">
          <text v-for="tag in dishLabels(dish)" :key="tag" :class="{ 'category-tag': tag === dish.category }">{{ tag }}</text>
        </view>
      </view>
      <view class="catalog-cost">
        <text v-if="dishPortions(dish).length" class="catalog-price catalog-portions">{{ dishPriceText(dish) }}</text>
        <text v-else-if="dish.price != null" class="catalog-price"><text class="catalog-yuan">¥</text>{{ dish.price }}</text>
        <text v-else class="catalog-unpriced">价格待补</text>
      </view>
    </RippleButton>
    <button class="catalog-favorite press-feedback" :class="{ saved }" :aria-label="saved ? '取消收藏' + dish.name : '收藏' + dish.name"
      role="button" tabindex="0" :aria-pressed="saved" @click="$emit('favorite')"
      @keydown.enter.prevent="$emit('favorite')" @keydown.space.prevent="$emit('favorite')">
      <UiIcon :name="saved ? 'heart-filled' : 'heart'" />
    </button>
  </view>
</template>

<script setup>
import { dishArt, dishTone } from '../data/dishArt.js'
import UiIcon from './UiIcon.vue'
import RippleButton from './RippleButton.vue'
import { dishLabels, dishPortions, dishPriceText } from '../data/canteen.js'

defineProps({
  dish: { type: Object, required: true },
  stall: { type: Object, required: true },
  compact: Boolean,
  saved: Boolean
})
defineEmits(['open', 'favorite'])
</script>

<style scoped>
.catalog-card {
  position: relative;
  min-width: 0;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--surface);
  color: var(--ink);
  box-shadow: var(--card-shadow);
  transition: border-color 180ms ease, box-shadow 180ms ease;
}
.catalog-main {
  display: grid;
  width: 100%;
  height: 100%;
  grid-template-columns: 84px minmax(0, 1fr) auto;
  align-items: center;
  gap: 11px;
  padding: 12px;
  text-align: left;
  border-radius: inherit;
}
.catalog-visual { width: 100%; height: 84px; border-radius: 14px; overflow: hidden; background: var(--image-bg); }
.catalog-visual.illustrated { padding: 3px; background: var(--food-bg); }
.catalog-image { display: block; width: 100%; height: 100%; }
.catalog-copy { min-width: 0; }
.catalog-title { display: block; overflow-wrap: anywhere; font-size: 18px; line-height: 1.3; font-weight: 800; }
.catalog-stall { display: flex; align-items: center; gap: 3px; margin-top: 4px; color: var(--muted); font-size: 12px; line-height: 1.5; }
.catalog-stall .ui-icon { font-size: 14px; }
.catalog-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
.catalog-tags text { padding: 3px 6px; border-radius: 6px; background: var(--surface-alt); color: var(--muted); font-size: 11px; line-height: 1.3; overflow-wrap: anywhere; }
.catalog-tags .category-tag { color: var(--accent-ink); background: var(--accent-tint); font-weight: 680; }
.catalog-cost { align-self: end; padding-top: 39px; text-align: right; max-width: 82px; }
.catalog-price { color: var(--price-ink); font-size: 22px; font-weight: 820; letter-spacing: -.6px; line-height: 1.2; font-variant-numeric: tabular-nums; }
.catalog-portions { display: block; font-size: 12px; line-height: 1.55; white-space: normal; letter-spacing: 0; }
.catalog-yuan { margin-right: 2px; font-size: 13px; }
.catalog-unpriced { color: var(--muted); font-size: 11px; }
.catalog-favorite { position: absolute; top: 5px; right: 5px; display: grid; width: 40px; height: 40px; place-items: center; border-radius: 50%; color: var(--muted); font-size: 22px; }
.catalog-favorite.saved { color: var(--accent-ink); }
.catalog-favorite.saved .ui-icon { animation: heart-in 220ms var(--ease-ui); }
@keyframes heart-in { 0% { transform: scale(.78); } 65% { transform: scale(1.18); } 100% { transform: scale(1); } }
.compact .catalog-main { display: flex; flex-direction: column; align-items: stretch; gap: 9px; padding: 9px; }
.compact .catalog-visual { height: 122px; }
.compact .catalog-copy { padding: 0 3px; }
.compact .catalog-visual.illustrated { padding: 8px 9px 4px; }
.compact .catalog-tags { gap: 4px 3px; }
.compact .catalog-tags text { padding-inline: 5px; }
.compact .catalog-title { font-size: 15px; }
.compact .catalog-cost { max-width: none; align-self: start; padding: 0 3px 3px; margin-top: auto; text-align: left; }
.compact .catalog-favorite { top: 14px; right: 14px; width: 32px; height: 32px; background: var(--surface); font-size: 19px; }
@media (min-width: 700px) {
  .catalog-main { grid-template-columns: 110px minmax(0,1fr) minmax(88px,auto); gap: 19px; padding: 15px 70px 15px 15px; }
  .catalog-visual { height: 94px; }
  .catalog-title { font-size: 20px; }
  .catalog-stall { font-size: 13px; }
  .catalog-tags { margin-top: 10px; gap: 6px; }
  .catalog-tags text { padding: 3px 8px; font-size: 12px; }
  .catalog-cost { max-width: 150px; padding: 0; align-self: center; }
  .catalog-price { font-size: 25px; }
  .catalog-portions { font-size: 14px; }
  .catalog-favorite { right: 14px; top: calc(50% - 20px); font-size: 24px; }
  .compact .catalog-main { padding: 13px; gap: 12px; }
  .compact .catalog-visual { height: 148px; }
  .compact .catalog-title { font-size: 18px; }
  .compact .catalog-favorite { top: 21px; right: 21px; width: 38px; height: 38px; font-size: 22px; }
}
@media (max-width: 350px) {
  .catalog-main { grid-template-columns: 65px minmax(0,1fr) auto; gap: 8px; padding: 9px; }
  .catalog-visual { height: 72px; }
  .catalog-cost { max-width: 62px; }
  .catalog-price { font-size: 19px; }
  .catalog-portions { font-size: 11px; }
}
@media (hover: hover) {
  .catalog-card:hover { border-color: var(--accent-main); }
  .catalog-favorite:hover { color: var(--accent-ink); background: var(--accent-tint); }
}
@media (prefers-reduced-motion: reduce) { .catalog-favorite.saved .ui-icon { animation: none; } }
</style>
