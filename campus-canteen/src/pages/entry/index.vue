<template>
  <view class="entry-page" :style="themeStyle" :data-mode="personal.mode">
    <view class="entry-header">
      <view class="entry-brand">
        <view class="brand-icon" aria-hidden="true"><view class="brand-bowl" /></view>
        <text>陕科大干饭助手</text>
      </view>
      <text class="campus-badge">仅供测试使用</text>
    </view>

    <view class="entry-main">
      <view class="entry-intro">
        <image class="entry-art" src="/static/lucky-bowl.svg" mode="aspectFit" aria-hidden="true" />
        <view class="entry-title">今天吃什么<text>？</text></view>
        <view class="entry-stats">
          <text>{{ canteenCount }} 个食堂</text><text>{{ stalls.length }} 个分组</text><text>{{ dishes.length }} 道菜</text>
        </view>
      </view>

      <view class="entry-options">
        <button class="entry-card student-card" role="button" tabindex="0" aria-label="进入学生端"
          @click="enterStudent" @keydown.enter.prevent="enterStudent" @keydown.space.prevent="enterStudent">
          <view class="student-head">
            <text class="card-title">学生端</text>
            <text class="card-caption">查菜单、看价格，也可以摇骰子选一餐</text>
          </view>
          <view v-if="previewDishes.length" class="preview-grid" aria-hidden="true">
            <view v-for="dish in previewDishes" :key="dish.id" class="preview-dish">
              <image class="preview-art" :class="dishTone(dish)" :src="dish.image || dishArt(dish)"
                :mode="dish.image ? 'aspectFill' : 'aspectFit'" />
              <text class="preview-name">{{ dish.name }}</text>
              <text class="preview-price">{{ dish.price == null ? '待定' : '¥' + dish.price }}</text>
            </view>
          </view>
          <view class="entry-action">进入学生端 <UiIcon name="arrow-right" /></view>
        </button>
        <button class="entry-card admin-card" role="button" tabindex="0" aria-label="进入管理后台"
          @click="enterAdmin" @keydown.enter.prevent="enterAdmin" @keydown.space.prevent="enterAdmin">
          <view class="admin-icon"><UiIcon name="shop" /></view>
          <view class="admin-copy">
            <text class="card-title">管理后台</text>
            <text class="card-caption">维护菜单、上传图片、审核投稿</text>
          </view>
          <UiIcon name="arrow-right" />
        </button>
      </view>
    </view>

    <view class="entry-footer">测试期间，价格与供应情况以食堂现场为准</view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { dishArt, dishTone } from '../../data/dishArt.js'
import { dishes, refreshCatalog, stalls, stallsById } from '../../data/catalog.js'
import { readPersonal } from '../../data/personal.js'
import { appearanceTokens } from '../../data/appearance.js'
import UiIcon from '../../components/UiIcon.vue'

const personal = ref(readPersonal())
const themeStyle = computed(() => appearanceTokens(personal.value))
const canteenCount = computed(() => new Set(stalls.value.map(stall => stall.canteen).filter(Boolean)).size)
const previewDishes = computed(() => {
  const preview = []
  const usedArt = new Set()
  for (const canteen of new Set(stalls.value.map(stall => stall.canteen))) {
    const items = dishes.value.filter(item => stallsById.value[item.stallId]?.canteen === canteen)
    const dish = items.find(item => item.name.length <= 5 && !usedArt.has(item.image || dishArt(item))) || items[0]
    if (dish) {
      preview.push(dish)
      usedArt.add(dish.image || dishArt(dish))
    }
    if (preview.length === 3) break
  }
  return preview
})

onShow(() => {
  personal.value = readPersonal()
  void refreshCatalog()
})

function enterStudent() {
  uni.navigateTo({ url: '/pages/index/index' })
}

function enterAdmin() {
  // #ifdef H5
  window.location.href = '/admin/index.html'
  // #endif
  // #ifndef H5
  uni.showToast({ title: '请在浏览器中打开管理后台', icon: 'none' })
  // #endif
}
</script>

<style scoped>
.entry-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  padding: calc(16px + var(--status-bar-height, 0px)) 16px calc(16px + env(safe-area-inset-bottom, 0px));
  color: var(--ink);
  background: radial-gradient(ellipse at 50% 0%, var(--accent-tint), transparent 65%), var(--page-bg);
}
@supports (height: 100dvh) { .entry-page { min-height: 100dvh; } }
.entry-header, .entry-brand, .admin-card, .entry-action, .entry-stats { display: flex; align-items: center; }
.entry-header { width: 100%; max-width: 1040px; justify-content: space-between; margin: 0 auto; }
.entry-brand { color: var(--accent-ink); gap: 9px; font-size: 17px; font-weight: 800; }
.campus-badge { color: var(--accent-ink); font-size: 12px; font-weight: 700; border: 1px solid currentColor; border-radius: 20px; padding: 4px 10px; }
.entry-main { width: 100%; max-width: 460px; display: grid; gap: 24px; margin: auto; padding: 20px 0; }
.entry-intro { text-align: center; }
.entry-art { width: 100%; height: clamp(100px, 19vh, 183px); display: block; margin: 0 auto 8px; animation: rise 340ms var(--ease-ui); }
.entry-title { padding-left: .5em; font-size: clamp(33px, 10vw, 43px); font-weight: 900; letter-spacing: -1px; line-height: 1.22; }
.entry-title text { color: var(--accent-ink); }
.entry-stats { margin-top: 11px; justify-content: center; color: var(--muted); font-size: 13px; font-weight: 600; }
.entry-stats text { line-height: 1.1; padding: 0 12px; }
.entry-stats text + text { border-left: 1px solid var(--line); }
.entry-options { min-width: 0; display: grid; gap: 12px; animation: rise 250ms var(--ease-ui); }
.entry-card { display: block; width: 100%; min-width: 0; padding: 18px; background: var(--surface); border-radius: 23px; border: 1px solid var(--line); box-shadow: var(--card-shadow); text-align: left; white-space: normal; transition: transform 150ms var(--ease-ui), border-color 150ms; }
.entry-card:active { transform: scale(.986); }
.card-title, .card-caption, .preview-name, .preview-price { display: block; }
.card-title { font-size: 21px; font-weight: 820; line-height: 1.3; }
.card-caption { color: var(--muted); margin-top: 4px; font-size: 13px; }
.preview-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 9px; margin: 15px 0 14px; }
.preview-art { display: block; width: 100%; height: clamp(68px,10vh,105px); background: var(--food-bg, var(--image-bg)); border-radius: 14px; }
.preview-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 700; margin-top: 5px; }
.preview-price { font-size: 16px; font-weight: 820; color: var(--price-ink); }
.entry-action { justify-content: center; gap: 8px; min-height: 49px; border-radius: 15px; font-size: 16px; font-weight: 750; color: var(--surface); background: var(--accent-ink); }
.entry-card.admin-card { display: flex; gap: 13px; color: var(--accent-ink); font-size: 19px; }
.admin-icon { flex: 0 0 43px; height: 43px; display: grid; place-items: center; border-radius: 15px; font-size: 25px; background: var(--accent-tint); }
.admin-copy { flex: 1; }
.admin-copy .card-title { font-size: 17px; color: var(--ink); }
.admin-copy .card-caption { font-size: 12px; }
.entry-footer { text-align: center; font-size: 12px; color: var(--muted); }
@keyframes rise { from { opacity: .35; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (min-width: 820px) {
  .entry-page { padding: 30px 40px; }
  .entry-main { max-width: 1000px; grid-template-columns: 1fr minmax(370px, 46%); align-items: center; gap: 5%; }
  .entry-art { height: clamp(175px, 33vh, 295px); }
  .entry-title { font-size: clamp(43px, 5vw, 61px); }
  .entry-stats { font-size: 16px; margin-top: 20px; }
  .entry-card { padding: 24px; }
  .card-title { font-size: 25px; }
  .card-caption { font-size: 14px; }
  .preview-grid { margin: 22px 0; }
  .preview-art { height: 107px; }
}
@media (max-height: 720px) and (max-width: 819px) {
  .entry-main { gap: 16px; padding: 14px 0; }
  .entry-art { height: 90px; }
  .entry-title { font-size: 31px; }
  .entry-card { padding: 13px; }
  .preview-grid { margin: 10px 0; }
}
@media (max-height: 610px) and (max-width: 819px) {
  .entry-art { display: none; }
  .preview-art { height: 60px; }
}
@media (hover: hover) { .entry-card:hover { border-color: var(--accent-ink); } }
@media (prefers-reduced-motion: reduce) {
  .entry-art, .entry-options, .entry-card { animation: none; transition: none; }
  .entry-card:active { transform: none; }
}
/* #ifdef MP-WEIXIN */
.entry-header { margin-top: 44px; }
/* #endif */
</style>
