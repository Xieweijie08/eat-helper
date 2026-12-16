<template>
  <view class="detail-page" :style="themeStyle" :data-mode="personal.mode">
    <view v-if="stall" class="page-shell detail-shell">
      <view class="stall-hero" :class="{ collection: stall.kind === 'category' }">
        <RippleButton v-if="stall.kind !== 'category'" class="store-photo" :aria-label="stall.image ? '查看窗口照片' : '补充窗口照片'" @click="openStorePhoto">
          <image v-if="stall.image" :src="stall.image" mode="aspectFill" />
          <view v-if="stall.image" class="store-photo-caption"><text>查看店面图</text><UiIcon name="arrow-right" /></view>
          <view v-else class="missing-store photo-placeholder"><UiIcon name="plus" /><text>补充店面图</text></view>
        </RippleButton>
        <view class="store-info">
          <view class="store-title-row">
            <text class="store-name">{{ stall.name }}</text>
            <button class="favorite-stall press-feedback" :aria-pressed="favorite" role="button" tabindex="0"
              @click="favoriteStall" @keydown.enter.prevent="favoriteStall" @keydown.space.prevent="favoriteStall">
              <UiIcon :name="favorite ? 'heart-filled' : 'heart'" />
              <text>{{ favorite ? '已收藏' : stall.kind === 'category' ? '收藏合集' : '收藏窗口' }}</text>
            </button>
          </view>
          <view v-if="location" class="store-location"><UiIcon name="pin" /><text class="location-copy">{{ location }}{{ stall.kind === 'category' ? ' · 窗口待补' : '' }}</text></view>
          <view v-if="reviewRows.length" class="store-rating">
            <text class="rating-number">★ {{ averageRating(reviewRows) }}</text>
            <text class="rating-count">{{ reviewRows.length }} 条评价</text>
          </view>
        </view>
      </view>

      <view class="detail-grid">
        <view class="detail-section">
          <view class="detail-heading">
            <view class="heading-copy">
              <text class="detail-title">{{ stall.kind === 'category' ? '合集菜单' : '窗口菜单' }}</text>
              <text class="muted">{{ menu.length }} 道菜</text>
            </view>
            <view v-if="menu.length > 2" class="menu-arrows">
              <button class="scroll-arrow" role="button" tabindex="0" aria-label="向左滑动菜单"
                @click="shiftMenu(-1)" @keydown.enter.prevent="shiftMenu(-1)" @keydown.space.prevent="shiftMenu(-1)">‹</button>
              <button class="scroll-arrow" role="button" tabindex="0" aria-label="向右滑动菜单"
                @click="shiftMenu(1)" @keydown.enter.prevent="shiftMenu(1)" @keydown.space.prevent="shiftMenu(1)">›</button>
            </view>
          </view>
          <text v-if="menu.length" class="menu-hint">左右滑动查看 · 双击菜品收藏</text>
          <scroll-view v-if="menu.length" class="menu-scroll" scroll-x :show-scrollbar="false" :scroll-left="requestedOffset"
            :scroll-into-view="menuAnchor" :scroll-with-animation="animateScroll" @scroll="measureScroll">
            <view class="menu-track">
              <view v-for="dish in menu" :id="'menu-' + dish.id" :key="dish.id" class="menu-card" :class="{ highlighted: dish.id === selectedDish }">
                <RippleButton class="menu-card-tap" :aria-label="dish.image ? '查看' + dish.name + '图片' : '补充' + dish.name + '照片'"
                  @click="activateDish(dish, $event)">
                  <image v-if="dish.image" class="menu-photo" :src="dish.image" mode="aspectFill" />
                  <view v-else class="menu-photo missing-dish" :class="dishTone(dish)">
                    <image class="menu-art" :src="dishArt(dish)" mode="aspectFit" lazy-load aria-hidden="true" />
                    <view class="add-picture"><UiIcon name="plus" /><text>补充照片</text></view>
                  </view>
                  <view class="menu-copy">
                    <text class="menu-name">{{ dish.name }}</text>
                    <view v-if="dishLabels(dish).length" class="menu-tags"><text v-for="tag in dishLabels(dish)" :key="tag">{{ tag }}</text></view>
                    <text v-if="dishPortions(dish).length" class="menu-price menu-portions">{{ dishPriceText(dish) }}</text>
                    <text v-else-if="dish.price != null" class="menu-price"><text>¥</text>{{ dish.price }}</text>
                    <text v-else class="muted menu-unpriced">价格待补</text>
                  </view>
                </RippleButton>
                <button class="dish-favorite press-feedback" :class="{ saved: dishSaved(dish.id) }" role="button" tabindex="0"
                  :aria-pressed="dishSaved(dish.id)" :aria-label="(dishSaved(dish.id) ? '取消收藏' : '收藏') + dish.name"
                  @click="favoriteDish(dish.id)" @keydown.enter.prevent="favoriteDish(dish.id)" @keydown.space.prevent="favoriteDish(dish.id)">
                  <UiIcon :name="dishSaved(dish.id) ? 'heart-filled' : 'heart'" />
                </button>
              </view>
            </view>
          </scroll-view>
          <text v-else class="muted">这个窗口还没有菜品。</text>
        </view>

        <WindowReviews :key="stall.id" :stall="stall" :personal="personal" @change="reviewRows = $event" />
      </view>
    </view>
    <view v-else class="page-shell missing">
      <text>{{ loading ? '正在加载窗口' : '没有找到这个窗口' }}</text>
      <button v-if="!loading" class="review-trigger" @click="returnHome">返回食堂菜单</button>
    </view>

    <PhotoViewer v-if="picture" :photos="picture.photos" :initial-id="picture.id" @close="picture = null" />
    <PhotoContribution v-if="photoTarget" :target="photoTarget" @close="photoTarget = null" />
  </view>
</template>

<script setup>
import { dishArt, dishTone } from '../../data/dishArt.js'
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import PhotoContribution from '../../components/PhotoContribution.vue'
import PhotoViewer from '../../components/PhotoViewer.vue'
import RippleButton from '../../components/RippleButton.vue'
import UiIcon from '../../components/UiIcon.vue'
import WindowReviews from '../../components/WindowReviews.vue'
import { averageRating, dishLabels, dishPortions, dishPriceText, stallLocation } from '../../data/canteen.js'
import { dishes, dishesById, refreshCatalog, stallsById } from '../../data/catalog.js'
import { appearanceTokens } from '../../data/appearance.js'
import { isFavorite, readPersonal, recordVisit, toggleFavorite } from '../../data/personal.js'

const stallId = ref('')
const stall = computed(() => Object.prototype.hasOwnProperty.call(stallsById.value, stallId.value) ? stallsById.value[stallId.value] : null)
const loading = ref(true)
const selectedDish = ref('')
const personal = ref(readPersonal())
const themeStyle = computed(() => appearanceTokens(personal.value))
const reviewRows = ref([])
const menu = computed(() => dishes.value.filter(dish => dish.stallId === stall.value?.id))
const location = computed(() => stall.value ? stallLocation(stall.value) : '')
const favorite = computed(() => stall.value && isFavorite(personal.value, 'stall', stall.value.id))
const picture = ref(null)
const photoTarget = ref(null)
const menuAnchor = ref('')
const requestedOffset = ref(0)
const animateScroll = ref(true)
let actualOffset = 0
let tap

onLoad(async (options) => {
  uni.setNavigationBarColor({
    frontColor: personal.value.mode === 'dark' ? '#ffffff' : '#000000',
    backgroundColor: themeStyle.value['--surface']
  })
  // #ifdef H5
  animateScroll.value = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // #endif
  stallId.value = options.id
  const refresh = refreshCatalog()
  if (!stall.value || (options.dish && !dishesById.value[options.dish])) await refresh
  loading.value = false
  if (!stall.value) return

  const dish = dishesById.value[options.dish]
  selectedDish.value = dish?.stallId === stall.value.id ? dish.id : ''
  personal.value = selectedDish.value ? recordVisit('dish', selectedDish.value) : recordVisit('stall', stall.value.id)
  uni.setNavigationBarTitle({ title: stall.value.kind === 'category' ? '合集详情' : '窗口详情' })
  if (selectedDish.value) {
    await nextTick()
    menuAnchor.value = 'menu-' + selectedDish.value
  }
})

function measureScroll(event) {
  actualOffset = event.detail.scrollLeft || 0
}

async function shiftMenu(direction) {
  menuAnchor.value = ''
  const current = actualOffset
  if (requestedOffset.value !== current) {
    requestedOffset.value = current
    await nextTick()
  }
  requestedOffset.value = Math.max(0, current + direction * 220)
}

function favoriteStall() {
  personal.value = toggleFavorite('stall', stall.value.id)
}

function dishSaved(id) {
  return isFavorite(personal.value, 'dish', id)
}

function favoriteDish(id) {
  clearTap()
  personal.value = toggleFavorite('dish', id)
  uni.showToast({ title: dishSaved(id) ? '已收藏菜品' : '已取消收藏', icon: 'none' })
}

function clearTap() {
  if (tap) clearTimeout(tap.timer)
  tap = null
}

function activateDish(dish, event) {
  if (tap?.id === dish.id) {
    favoriteDish(dish.id)
    return
  }
  clearTap()
  if (event?.type === 'keydown') { openDishPhoto(dish); return }
  tap = { id: dish.id, timer: setTimeout(() => {
    tap = null
    openDishPhoto(dish)
  }, 290) }
}

function openDishPhoto(dish) {
  if (!dish.image) {
    photoTarget.value = { type: 'dish', id: dish.id, name: dish.name }
    return
  }
  picture.value = {
    id: dish.id,
    photos: menu.value.filter(item => item.image).map(item => ({ id: item.id, src: item.image, label: item.name }))
  }
}

function openStorePhoto() {
  clearTap()
  const current = stall.value
  if (!current.image) {
    photoTarget.value = { type: 'stall', id: current.id, name: current.name }
    return
  }
  picture.value = { id: current.id, photos: [{ id: current.id, src: current.image, label: current.name }] }
}

function returnHome() {
  uni.reLaunch({ url: '/pages/index/index' })
}

onBeforeUnmount(clearTap)
</script>

<style scoped>
.detail-page { min-height: 100vh; background: var(--page-bg); color: var(--ink); }
/* #ifdef H5 */
.detail-shell { animation: detail-in 185ms var(--ease-ui); }
@keyframes detail-in { from { opacity: .6; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .detail-shell { animation: none; } }
/* #endif */
.detail-shell { padding-top: 14px; }
@media (max-width: 699px) { .detail-shell { padding-inline: 13px; } }
.stall-hero { overflow: hidden; border: 1px solid var(--line); border-radius: 22px; background: var(--surface); }
.stall-hero .store-photo { position: relative; display: block; width: 100%; height: 175px; background: var(--image-bg); }
.store-photo image, .missing-store { display: block; width: 100%; height: 100%; }
.missing-store.photo-placeholder { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; color: var(--accent-ink); font-size: 12px; }
.missing-store .ui-icon, .missing-dish .ui-icon { font-size: 23px; }
.store-photo-caption { position: absolute; right: 10px; bottom: 10px; display: flex; align-items: center; gap: 4px; padding: 6px 9px; border-radius: 8px; background: #29251f; color: #fff6e9; font-size: 11px; }
.stall-hero.collection { background: linear-gradient(125deg, var(--accent-tint), var(--surface) 86%); }
.store-info { display: flex; flex-direction: column; justify-content: center; padding: 15px 17px 17px; }
.store-title-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px; }
.store-name { min-width: 0; overflow-wrap: anywhere; font-size: 29px; font-weight: 800; line-height: 1.2; }
.favorite-stall { display: flex; flex-shrink: 0; align-items: center; gap: 5px; margin-left: auto; padding: 10px; border-radius: 14px; background: var(--accent-tint); color: var(--accent-ink); font-size: 12px; font-weight: 700; }
.favorite-stall .ui-icon { font-size: 17px; }
.store-location { display: flex; align-items: center; gap: 7px; margin-top: 7px; color: var(--muted); font-size: 13px; }
.location-copy { min-width: 0; overflow-wrap: anywhere; }
.store-rating { display: flex; align-items: baseline; gap: 9px; margin-top: 8px; }
.rating-number { color: var(--rating-ink); font-size: 19px; font-weight: 800; }
.rating-count, .muted, .menu-hint { color: var(--muted); font-size: 12px; }
.detail-grid { display: grid; gap: 22px; margin-top: 19px; }
.detail-section { min-width: 0; }
.detail-heading, .heading-copy, .menu-arrows { display: flex; align-items: baseline; gap: 8px; }
.detail-heading { justify-content: space-between; }
.detail-title { font-size: 21px; font-weight: 800; }
.menu-hint { display: block; margin: 4px 0 8px; }
.menu-arrows { align-items: center; gap: 5px; }
.menu-arrows .scroll-arrow { display: grid; width: 35px; height: 35px; place-items: center; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: var(--accent-ink); font-size: 22px; line-height: 1; }
.menu-scroll { width: 100%; }
.menu-track { display: inline-flex; align-items: stretch; gap: 8px; padding: 1px 1px 5px; }
.menu-card { position: relative; width: 152px; flex: 0 0 152px; overflow: hidden; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); }
.menu-card.highlighted { border-color: var(--accent-ink); box-shadow: inset 0 0 0 1px var(--accent-ink); }
.menu-card .menu-card-tap { display: flex; flex-direction: column; width: 100%; height: 100%; text-align: left; }
.menu-photo { display: block; width: 100%; height: 112px; background: var(--image-bg); }
.menu-copy { display: flex; flex: 1; flex-direction: column; width: 100%; padding: 10px; white-space: normal; }
.menu-name { display: block; color: var(--ink); font-size: 15px; font-weight: 750; white-space: normal; overflow-wrap: anywhere; }
.menu-tags { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 4px; }
.menu-tags text { padding: 2px 5px; border-radius: 5px; background: var(--surface-alt); color: var(--muted); font-size: 11px; overflow-wrap: anywhere; }
.menu-tags text:first-child { background: var(--accent-tint); color: var(--accent-ink); }
.menu-price, .menu-unpriced { display: block; margin-top: auto; padding-top: 6px; }
.menu-price { color: var(--price-ink); font-size: 19px; font-weight: 800; }
.menu-portions { font-size: 11px; line-height: 1.4; }
.menu-price text { margin-right: 1px; font-size: 12px; }
.menu-card .dish-favorite { position: absolute; top: 5px; right: 5px; z-index: 3; display: grid; width: 32px; height: 32px; place-items: center; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); color: var(--muted); font-size: 17px; }
.menu-card .dish-favorite.saved { color: var(--accent-ink); background: var(--accent-tint); }
.dish-favorite.saved .ui-icon { animation: saved-heart 220ms var(--ease-ui); }
@keyframes saved-heart { 0% { transform: scale(.78); } 58% { transform: scale(1.16); } 100% { transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { .dish-favorite.saved .ui-icon { animation: none; } }
.missing { padding-top: 30px; }
.missing text { display: block; }
.missing button { display: inline-block; margin-top: 8px; padding: 4px 8px; color: var(--accent-ink); }
@media (min-width: 700px) {
  .detail-shell { padding-top: 24px; }
  .stall-hero .store-info:only-child { grid-column: 1 / -1; }
  .stall-hero { display: grid; grid-template-columns: 1.18fr 1fr; }
  .stall-hero .store-photo { height: 242px; }
  .store-info { padding: 24px 34px; }
  .store-name { font-size: 38px; }
  .store-location { font-size: 14px; }
  .detail-grid { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 25px; margin-top: 25px; }
  .detail-title { font-size: 24px; }
  .menu-card { width: 165px; flex-basis: 165px; }
  .menu-photo { height: 112px; }
}
/* #ifdef H5 */
@media (orientation: landscape) {
  .detail-shell { padding-left: max(20px, env(safe-area-inset-left, 0px)); padding-right: max(20px, env(safe-area-inset-right, 0px)); }
}
/* #endif */
.menu-card .missing-dish { position: relative; background: var(--food-bg); }
.menu-art { display: block; width: 100%; height: 78%; }
.add-picture { position: absolute; bottom: 5px; width: 100%; display: flex; align-items: center; justify-content: center; gap: 3px; font-size: 11px; color: var(--accent-ink); }
</style>
