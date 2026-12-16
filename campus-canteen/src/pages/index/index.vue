<template>
  <view class="home" :style="themeStyle" :data-mode="personal.mode" @click="canteenOpen = false">
    <view class="top-stack">
      <view class="status-bar" :style="{ height: statusBar + 'px' }" />
      <button class="topbar" role="button" tabindex="0" aria-label="返回顶部"
        @click="scrollToTop" @keydown.enter.prevent="scrollToTop" @keydown.space.prevent="scrollToTop">
        <view class="topbar-inner">
          <view class="brand-lockup">
            <view class="brand-icon" aria-hidden="true"><view class="brand-bowl" /></view>
            <text class="brand-name">今天吃什么</text>
            <text class="brand-context">陕科大干饭助手</text>
          </view>
          <view class="back-top"><UiIcon name="arrow-up" /></view>
        </view>
      </button>

      <view v-if="isCatalogView" class="controls-shell">
        <view class="explorer">
          <view class="search-row">
            <view class="search-box">
              <UiIcon name="search" class="search-icon" />
              <input v-model="query" class="search-input" :placeholder="view === 'dishes' ? '搜菜品、口味或标签' : '搜窗口、位置或菜品'"
                :placeholder-style="'color:' + themeStyle['--muted']" confirm-type="search" />
              <button v-if="query" class="clear-search" aria-label="清空搜索" @click="query = ''"><UiIcon name="close" /></button>
            </view>
            <view class="canteen-select" @click.stop>
              <button class="canteen-picker press-feedback" role="button" tabindex="0" :aria-expanded="canteenOpen"
                @click="canteenOpen = !canteenOpen" @keydown.enter.prevent="canteenOpen = !canteenOpen" @keydown.space.prevent="canteenOpen = !canteenOpen">
                <UiIcon name="pin" />
                <text class="canteen-name">{{ canteens[canteenIndex] }}</text>
                <UiIcon name="arrow-down" class="down-chevron" :class="{ 'chevron-open': canteenOpen }" />
              </button>
              <view v-if="canteenOpen" class="canteen-options">
                <button v-for="(name, index) in canteens" :key="name" class="canteen-option" role="button" tabindex="0"
                  :class="{ 'chosen-canteen': index === canteenIndex }" @click="changeCanteen(index)"
                  @keydown.enter.prevent="changeCanteen(index)" @keydown.space.prevent="changeCanteen(index)">{{ name }}</button>
              </view>
            </view>
          </view>

          <view v-if="view === 'dishes'" class="filters" :class="{ 'instant-filter': instantFilter }">
            <view class="filter-row">
              <text class="filter-label">类型</text>
              <view class="chip-group">
                <button v-for="(item, index) in categories" :key="item" class="chip" :class="chipPlacement(index, categoryIndex)"
                  role="button" tabindex="0" :aria-pressed="category === item" @click="selectFilter('category', item)"
                  @keydown.enter.prevent="selectFilter('category', item, true)" @keydown.space.prevent="selectFilter('category', item, true)">
                  <text class="chip-label">{{ item }}</text>
                </button>
              </view>
            </view>
            <view class="filter-row">
              <text class="filter-label">价格</text>
              <view class="chip-group">
                <button v-for="(option, index) in priceOptions" :key="option.label" class="chip" :class="chipPlacement(index, priceIndex)"
                  role="button" tabindex="0" :aria-pressed="price === option.value" @click="selectFilter('price', option.value)"
                  @keydown.enter.prevent="selectFilter('price', option.value, true)" @keydown.space.prevent="selectFilter('price', option.value, true)">
                  <text class="chip-label">{{ option.label }}</text>
                </button>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <view v-if="isCatalogView" :key="view" class="page-shell home-shell tab-content"
      :class="{ 'from-left': tabDirection === -1, 'from-right': tabDirection === 1 }">
      <view class="results-heading">
        <view class="results-title-group">
          <text class="results-title">{{ view === 'dishes' ? '食堂菜单' : '窗口与合集' }}</text>
          <text class="results-count">{{ resultSummary }}</text>
        </view>
        <view class="result-actions">
          <button v-if="view === 'dishes'" class="result-action price-sort press-feedback" :class="{ toggled: priceSort }"
            role="button" tabindex="0" @click="togglePriceSort" @keydown.enter.prevent="togglePriceSort" @keydown.space.prevent="togglePriceSort">
            <text>{{ priceSort === 'asc' ? '价格升序' : priceSort === 'desc' ? '价格降序' : '价格排序' }}</text>
            <view v-if="!priceSort" class="sort-both" aria-hidden="true" />
            <UiIcon v-else name="arrow-up" class="sort-direction" :class="{ descending: priceSort === 'desc' }" />
          </button>
          <button class="result-action layout-toggle press-feedback" role="button" tabindex="0" :aria-label="doubleColumn ? '切换单列' : '切换双列'"
            @click="doubleColumn = !doubleColumn" @keydown.enter.prevent="doubleColumn = !doubleColumn" @keydown.space.prevent="doubleColumn = !doubleColumn">
            <view class="layout-icon" :class="{ 'layout-icon-single': doubleColumn }" />
            <text>{{ doubleColumn ? '单列' : '双列' }}</text>
          </button>
        </view>
      </view>

      <view v-if="view === 'dishes' && visibleDishes.length" :key="category" class="result-grid"
        :class="{ 'is-double': doubleColumn, 'category-in': categoryMotion }">
        <CatalogDish v-for="dish in visibleDishes" :key="dish.id" :dish="dish" :stall="stallsById[dish.stallId]"
          :compact="doubleColumn" :saved="isFavorite(personal, 'dish', dish.id)"
          @open="openStall(dish.stallId, dish.id)" @favorite="favoriteDish(dish.id)" />
      </view>

      <view v-else-if="view === 'stalls' && visibleStalls.length" class="result-grid stall-list" :class="{ 'is-double': doubleColumn }">
        <view v-for="stall in visibleStalls" :key="stall.id" class="stall-card">
          <RippleButton class="stall-header" @click="openStall(stall.id)">
            <image v-if="stall.image" class="stall-image" :src="stall.image" mode="aspectFill" />
            <view v-else-if="stall.kind === 'category'" class="stall-image group-total">
              <text class="total-value">{{ menusByStall[stall.id].length }}</text><text>道菜</text>
            </view>
            <view v-else class="stall-image photo-placeholder">待补照片</view>
            <view class="stall-info">
              <text class="stall-name">{{ stall.name }}</text>
              <view v-if="stallRatings[stall.id]?.count" class="stall-meta">
                <text class="stall-rating">★ {{ stallRatings[stall.id].average }}</text>
                <text class="review-count">（{{ stallRatings[stall.id].count }} 条评价）</text>
              </view>
              <view class="stall-location"><UiIcon name="pin" /><text>{{ stallLocation(stall) }}{{ stall.kind === 'category' ? ' · 窗口待补' : '' }}</text></view>
            </view>
            <view class="details-link"><text>详情</text><UiIcon name="arrow-right" /></view>
          </RippleButton>
          <view v-if="stall.kind !== 'category'" class="stall-tags">
            <text v-for="tag in stall.tags" :key="tag" class="stall-tag">{{ tag }}</text>
          </view>
          <scroll-view class="menu-scroll" scroll-x enable-flex :show-scrollbar="false">
            <view class="menu-strip">
              <DishCard v-for="dish in menusByStall[stall.id]" :key="dish.id" :dish="dish" :compact="doubleColumn" @open="openStall(stall.id, dish.id)" />
            </view>
          </scroll-view>
        </view>
      </view>

      <view v-else class="empty-state">
        <text class="empty-title">{{ view === 'dishes' ? '没有符合条件的菜品' : '没有符合条件的窗口' }}</text>
        <button class="reset-button" @click="resetFilters">清空筛选</button>
      </view>
    </view>
    <view v-else-if="view === 'random'" class="page-shell home-shell tab-content"
      :style="{ '--status-gap': statusBar + 'px' }"
      :class="{ 'from-left': tabDirection === -1, 'from-right': tabDirection === 1 }">
      <RandomPick :initial="returningDraw" :diet="personal.diet" @open="openDrawResult" />
    </view>
    <view v-else class="page-shell home-shell profile-page" :class="{ 'profile-in': tabDirection !== 0 }">
      <ProfilePanel :personal="personal" :reviews="localReviews" @update="savePersonal" @theme-change="changeTheme" @open="openStall" />
    </view>

    <view class="bottom-nav">
      <view class="nav-items" aria-label="页面导航">
        <view class="nav-selection" :class="{ 'nav-instant': quietTabs }"
          :style="{ width: (100 / tabs.length) + '%', transform: 'translateX(' + tabIndex * 100 + '%)' }" aria-hidden="true" />
        <button v-for="tab in tabs" :key="tab.id" class="nav-item" :class="{ current: view === tab.id }"
          role="button" tabindex="0" :aria-pressed="view === tab.id" @click="switchView(tab.id)"
          @keydown.enter.prevent="switchView(tab.id, true)" @keydown.space.prevent="switchView(tab.id, true)">
          <view class="nav-icon">
            <view v-if="tab.id === 'dishes'" class="nav-dish" aria-hidden="true" />
            <view v-else-if="tab.id === 'random'" class="nav-die" aria-hidden="true" />
            <UiIcon v-else :name="tab.icon" />
          </view>
          <text>{{ tab.label }}</text>
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, nextTick, provide, ref, watch } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import DishCard from '../../components/DishCard.vue'
import CatalogDish from '../../components/CatalogDish.vue'
import ProfilePanel from '../../components/ProfilePanel.vue'
import RandomPick from '../../components/RandomPick.vue'
import RippleButton from '../../components/RippleButton.vue'
import UiIcon from '../../components/UiIcon.vue'
import { averageRating, readLocalReviews, reviewsFor, stallLocation } from '../../data/canteen.js'
import { canteens, categories, dishes, refreshCatalog, stalls, stallsById } from '../../data/catalog.js'
import { appearanceTokens } from '../../data/appearance.js'
import { rememberDrawForReturn, takeReturningDraw } from '../../data/draw.js'
import { isFavorite, readPersonal, toggleFavorite, updatePersonal } from '../../data/personal.js'

const priceOptions = [
  { label: '不限', value: 0 },
  { label: '10 元以内', value: 10 },
  { label: '15 元以内', value: 15 },
  { label: '20 元以内', value: 20 }
]
const tabs = [
  { id: 'dishes', label: '菜单', icon: 'menu' },
  { id: 'stalls', label: '窗口', icon: 'shop' },
  { id: 'random', label: '随心' },
  { id: 'profile', label: '我的', icon: 'person' }
]

const returningDraw = ref(takeReturningDraw())
const view = ref(returningDraw.value ? 'random' : 'dishes')
const isCatalogView = computed(() => view.value === 'dishes' || view.value === 'stalls')
const category = ref('全部')
const price = ref(0)
const query = ref('')
const canteenIndex = ref(0)
const canteenOpen = ref(false)
const localReviews = ref({})
const personal = ref(readPersonal())
const doubleColumn = ref(false)
const priceSort = ref('')
const instantFilter = ref(false)
const categoryMotion = ref(false)
const tabDirection = ref(0)
const quietTabs = ref(false)
const tabIndex = computed(() => tabs.findIndex(tab => tab.id === view.value))
const themeStyle = computed(() => appearanceTokens(personal.value))
const categoryIndex = computed(() => categories.value.indexOf(category.value))
const priceIndex = computed(() => priceOptions.findIndex(option => option.value === price.value))
const menusByStall = computed(() => {
  const menus = Object.fromEntries(stalls.value.map(stall => [stall.id, []]))
  for (const dish of dishes.value) menus[dish.stallId]?.push(dish)
  return menus
})
watch(categories, items => {
  if (!items.includes(category.value)) category.value = '全部'
})
let statusBar = 0
let openingWindow = false
const rippleReset = ref(0)
provide('card-ripple-reset', rippleReset)
onHide(() => { rippleReset.value++ })

// #ifndef H5
statusBar = uni.getWindowInfo().statusBarHeight || 0
// #endif

onShow(() => {
  rippleReset.value++
  openingWindow = false
  void refreshCatalog()
  const snapshot = takeReturningDraw()
  if (snapshot && view.value !== 'random') {
    returningDraw.value = snapshot
    view.value = 'random'
  }
  localReviews.value = readLocalReviews()
  personal.value = readPersonal()
})

const searchTerms = computed(() => query.value.toLowerCase().split(/[\s、，,]+/).filter(Boolean))
const filteredCanteen = computed(() => canteenIndex.value ? canteens.value[canteenIndex.value] : '')
watch(canteens, (items, previous) => {
  canteenIndex.value = Math.max(0, items.indexOf(previous[canteenIndex.value]))
})

const stallRatings = computed(() => Object.fromEntries(stalls.value.map(stall => {
  const reviews = reviewsFor(stall, localReviews.value)
  return [stall.id, { average: averageRating(reviews), count: reviews.length }]
})))

function matchesCanteen(stall) {
  return !filteredCanteen.value || stall.canteen === filteredCanteen.value
}

function matchesSearch(fields) {
  const searchable = fields.join(' ').toLowerCase()
  return searchTerms.value.every(term => searchable.includes(term))
}

const visibleDishes = computed(() => {
  const matches = dishes.value.filter(dish => {
    const stall = stallsById.value[dish.stallId]
    return matchesCanteen(stall)
      && (category.value === '全部' || dish.category === category.value)
      && (!price.value || (dish.price != null && dish.price <= price.value))
      && matchesSearch([dish.name, dish.category, dish.tag, ...(dish.tags || []), stall.name, stallLocation(stall), ...stall.tags])
  })
  if (!priceSort.value) return matches
  const direction = priceSort.value === 'asc' ? 1 : -1
  return matches.sort((a, b) => {
    if (a.price == null) return b.price == null ? 0 : 1
    if (b.price == null) return -1
    return direction * (a.price - b.price)
  })
})

const visibleStalls = computed(() => stalls.value.filter(stall => {
  if (!matchesCanteen(stall)) return false
  const fields = [stall.name, stallLocation(stall), ...stall.tags]
  if (matchesSearch(fields)) return true
  return menusByStall.value[stall.id].some(dish =>
    matchesSearch([...fields, dish.name, dish.category, ...(dish.tags || [])]))
}))

const resultSummary = computed(() => view.value === 'dishes'
  ? `${visibleDishes.value.length} 道菜`
  : `${visibleStalls.value.length} 个分组`)

function togglePriceSort() {
  const nextSort = { '': 'asc', asc: 'desc', desc: '' }
  priceSort.value = nextSort[priceSort.value]
}

function chipPlacement(index, activeIndex) {
  return {
    selected: index === activeIndex,
    'chip-before': index === activeIndex - 1,
    'chip-after': index === activeIndex + 1
  }
}

// Changing the result set should never leave the first match offscreen.
watch([query, category, price, canteenIndex, priceSort, doubleColumn], () => {
  if (isCatalogView.value) uni.pageScrollTo({ scrollTop: 0, duration: 0 })
})

function selectFilter(field, value, keyboard = false) {
  instantFilter.value = keyboard
  if (field === 'category') {
    categoryMotion.value = !keyboard && category.value !== value
    category.value = value
  } else price.value = value
}

function savePersonal(changes) {
  personal.value = updatePersonal(changes)
}

// #ifdef H5
let themeTransition = null
let pendingTheme = null
// #endif

function changeTheme(changes, event) {
  // #ifdef H5
  if (themeTransition) {
    themeTransition.skipTransition()
    themeTransition = null
    savePersonal({ ...pendingTheme, ...changes })
    pendingTheme = null
    return
  }
  // #endif
  if (Object.entries(changes).every(([key, value]) => personal.value[key] === value)) return

  // #ifdef H5
  const x = event?.clientX ?? event?.detail?.x
  const y = event?.clientY ?? event?.detail?.y
  if (Number.isFinite(x) && Number.isFinite(y) && (x !== 0 || y !== 0) && document.startViewTransition
    && CSS.supports('selector(::view-transition-new(root))')
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
    pendingTheme = changes
    const transition = document.startViewTransition(async () => {
      if (themeTransition !== transition) return
      savePersonal(changes)
      pendingTheme = null
      await nextTick()
    })
    themeTransition = transition
    transition.ready.then(() => {
      if (themeTransition !== transition) return
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 270, easing: 'cubic-bezier(.23, 1, .32, 1)', pseudoElement: '::view-transition-new(root)' }
      )
    }, () => {})
    const clearTransition = () => {
      if (themeTransition === transition) themeTransition = null
    }
    transition.finished.then(clearTransition, clearTransition)
    return
  }
  // #endif
  savePersonal(changes)
}

function favoriteDish(id) {
  personal.value = toggleFavorite('dish', id)
}

function switchView(target, keyboard = false) {
  if (view.value === target) return scrollToTop()
  void refreshCatalog()
  if (view.value === 'random') returningDraw.value = null
  const targetIndex = tabs.findIndex(tab => tab.id === target)
  quietTabs.value = keyboard
  tabDirection.value = keyboard ? 0 : Math.sign(targetIndex - tabIndex.value)
  categoryMotion.value = false
  view.value = target
  query.value = ''
  canteenOpen.value = false
  uni.pageScrollTo({ scrollTop: 0, duration: 0 })
}

function scrollToTop() {
  let duration = 340
  // #ifdef H5
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) duration = 0
  // #endif
  uni.pageScrollTo({ scrollTop: 0, duration })
}

function changeCanteen(index) {
  canteenIndex.value = index
  canteenOpen.value = false
}

function resetFilters() {
  query.value = ''
  canteenIndex.value = 0
  categoryMotion.value = false
  category.value = '全部'
  price.value = 0
}

function openDrawResult(stallId, dishId, snapshot) {
  rememberDrawForReturn(snapshot)
  openStall(stallId, dishId, takeReturningDraw)
}

function openStall(stallId, dishId, onFail) {
  if (openingWindow) return
  openingWindow = true
  const dishQuery = dishId ? `&dish=${encodeURIComponent(dishId)}` : ''
  uni.navigateTo({
    url: `/pages/stall/index?id=${encodeURIComponent(stallId)}${dishQuery}`,
    animationType: 'slide-in-right',
    animationDuration: 240,
    fail(error) {
      openingWindow = false
      onFail?.(error)
    }
  })
}
</script>

<style scoped>
.home { min-height: 100vh; background: var(--page-bg); color: var(--ink); }
.top-stack { position: sticky; top: 0; z-index: 15; background: var(--surface); border-bottom: 1px solid var(--line); }
.status-bar { background: var(--surface); }
.topbar { display: block; width: 100%; overflow: visible; background: var(--surface); color: var(--ink); }
.topbar-inner { display: flex; max-width: 860px; min-height: 62px; align-items: center; justify-content: space-between; margin: 0 auto; padding: 0 14px; }
.brand-lockup { display: flex; align-items: center; gap: 10px; }
.brand-name { color: var(--accent-ink); font-size: 23px; font-weight: 850; letter-spacing: -.6px; line-height: 1.15; }
.brand-context { padding-left: 10px; border-left: 1px solid var(--line); color: var(--muted); font-size: 13px; font-weight: 650; line-height: 1.15; }
.back-top { display: flex; width: 36px; height: 36px; align-items: center; justify-content: center; border-radius: 50%; background: var(--surface-alt); color: var(--accent-ink); font-size: 18px; transition: transform 130ms var(--ease-ui); }
.topbar:active .back-top { transform: translateY(-2px); }
/* #ifdef MP-WEIXIN */
.topbar-inner { min-height: 44px; padding-right: 101px; }
.brand-name { font-size: 18px; }
.brand-icon { display: none; }
.brand-context { font-size: 11px; }
/* #endif */
.controls-shell { max-width: 860px; margin: 0 auto; padding: 0 12px 12px; }
.home-shell { max-width: 860px; padding: 7px 12px calc(79px + env(safe-area-inset-bottom)); }
.profile-page { padding-top: 15px; }
.explorer { min-width: 0; }
.search-row { display: flex; gap: 8px; align-items: stretch; }
.search-box { display: flex; flex: 1; min-width: 0; align-items: center; gap: 8px; padding: 0 12px; border: 1px solid var(--line); border-radius: 14px; background: var(--page-bg); }
.search-box:focus-within { border-color: var(--accent-ink); }
.search-icon { color: var(--muted); font-size: 18px; }
.search-input { flex: 1; width: 0; height: 39px; color: var(--ink); font-size: 13px; }
.clear-search { display: flex; min-width: 27px; min-height: 30px; align-items: center; justify-content: center; color: var(--muted); font-size: 19px; }
.canteen-select { position: relative; z-index: 2; min-width: 0; max-width: 48%; }
.canteen-picker { display: flex; justify-content: center; width: 100%; min-height: 41px; align-items: center; gap: 5px; padding: 0 10px; border: 1px solid transparent; border-radius: 14px; background: var(--accent-tint); color: var(--accent-ink); font-size: 13px; font-weight: 750; }
.canteen-name { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.canteen-picker .ui-icon { color: var(--accent-ink); font-size: 15px; }
.canteen-options { position: absolute; top: calc(100% + 5px); right: 0; width: max-content; min-width: 111px; max-width: min(70vw, 300px); max-height: min(46vh, 300px); overflow: auto; padding: 4px; border: 1px solid var(--line); border-radius: 9px; background: var(--surface); box-shadow: var(--card-shadow); transform-origin: top right; animation: canteen-open 150ms var(--ease-ui) both; }
@keyframes canteen-open {
  from { opacity: 0; transform: translateY(-3px) scale(.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.canteen-option { display: block; width: 100%; padding: 10px 12px; border-radius: 9px; text-align: left; white-space: normal; overflow-wrap: anywhere; color: var(--ink); font-size: 12px; }
.canteen-option.chosen-canteen { background: var(--accent-tint); color: var(--accent-ink); font-weight: 750; }
.down-chevron { transition: transform 150ms var(--ease-ui); }
.down-chevron.chevron-open { transform: rotate(180deg); }
.filters { display: flex; flex-direction: column; gap: 7px; margin-top: 12px; }
.filter-row { display: flex; align-items: baseline; gap: 8px; min-width: 0; max-width: 100%; }
.filter-label { flex-shrink: 0; color: var(--muted); font-size: 12px; font-weight: 650; }
.chip-group { display: flex; min-width: 0; flex-wrap: nowrap; overflow-x: auto; gap: 4px; padding: 1px 3px; scrollbar-width: none; }
.chip-group::-webkit-scrollbar { display: none; }
.chip { min-height: 31px; position: relative; flex-shrink: 0; overflow: visible; padding: 6px 8px; border-radius: 16px; color: var(--muted); font-size: 12px; font-weight: 700; line-height: 1.35; white-space: nowrap; transition: transform 135ms var(--ease-ui); }
.chip::before { position: absolute; inset: 0; border: 1px solid transparent; border-radius: inherit; background: var(--surface-alt); content: ''; transition: transform 135ms var(--ease-ui); }
.chip-label { position: relative; }
.chip.selected { color: var(--surface); }
.chip.selected::before { background: var(--accent-ink); transform: scaleX(1.05); }
.chip-before { transform: translateX(-2px); }
.chip-after { transform: translateX(2px); }
.instant-filter .chip, .instant-filter .chip::before { transition: none; }
.results-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 5px 8px; margin: 9px 1px 13px; }
.results-title-group { display: flex; align-items: baseline; gap: 8px; }
.results-title { font-size: 20px; font-weight: 820; }
.results-count { color: var(--muted); font-size: 12px; }
.result-actions { display: flex; gap: 5px; margin-left: auto; }
.result-action { display: flex; min-height: 36px; align-items: center; justify-content: center; gap: 6px; padding: 4px 9px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); color: var(--ink); font-size: 12px; font-weight: 650; }
.result-action.toggled { border-color: var(--accent-ink); background: var(--accent-tint); color: var(--accent-ink); }
.sort-both { width: 9px; display: grid; gap: 3px; color: var(--muted); }
.sort-both::before, .sort-both::after { border-inline: 4px solid transparent; content: ''; }
.sort-both::before { border-bottom: 5px solid currentColor; }
.sort-both::after { border-top: 5px solid currentColor; }
.sort-direction { font-size: 14px; transition: transform 160ms var(--ease-ui); }
.sort-direction.descending { transform: rotate(180deg); }
.layout-icon { display: block; width: 13px; height: 13px; border: 1px solid currentColor; border-radius: 3px; }
.layout-icon::after { display: block; width: 1px; height: 100%; margin: 0 auto; background: currentColor; content: ''; }
.layout-icon-single::after { width: 100%; height: 1px; margin: 5px 0 0; }
.result-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 11px; }
.result-grid.is-double { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.tab-content.from-left { --tab-from: -10px; animation: tab-in 205ms var(--ease-ui); }
.tab-content.from-right { --tab-from: 10px; animation: tab-in 205ms var(--ease-ui); }
.profile-in { animation: profile-in 175ms ease-out; }
.category-in { animation: category-in 170ms var(--ease-ui); }
@keyframes tab-in { from { opacity: .6; transform: translateX(var(--tab-from)); } to { opacity: 1; transform: translateX(0); } }
@keyframes profile-in { from { opacity: .5; } to { opacity: 1; } }
@keyframes category-in { from { opacity: .65; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
.stall-card { min-width: 0; overflow: hidden; border: 1px solid var(--line); border-radius: 20px; background: var(--surface); box-shadow: var(--card-shadow); }
.stall-header { display: flex; width: 100%; align-items: center; gap: 10px; padding: 12px 12px 0; text-align: left; }
.stall-image { display: block; flex: 0 0 57px; width: 57px; height: 57px; border-radius: 11px; background: var(--image-bg); }
.stall-image.group-total { display: flex; flex-direction: column; justify-content: center; align-items: center; border-radius: 16px; color: var(--accent-ink); background: var(--accent-tint); font-size: 11px; }
.total-value { font-size: 24px; line-height: 1.1; font-weight: 800; }
.stall-info { flex: 1; min-width: 0; }
.stall-name { display: block; overflow-wrap: anywhere; color: var(--ink); font-size: 18px; font-weight: 800; line-height: 1.18; }
.stall-meta, .stall-location { display: flex; align-items: center; }
.stall-meta { gap: 2px; margin-top: 3px; }
.stall-rating { flex-shrink: 0; color: var(--rating-ink); font-size: 12px; font-weight: 750; }
.review-count { color: var(--muted); font-size: 11px; }
.stall-location { gap: 4px; margin-top: 4px; color: var(--muted); font-size: 12px; }
.stall-location .ui-icon { font-size: 14px; }
.stall-location text { min-width: 0; overflow-wrap: anywhere; }
.details-link { display: flex; flex-shrink: 0; align-items: center; gap: 2px; color: var(--accent-ink); font-size: 11px; font-weight: 700; }
.details-link .ui-icon { font-size: 16px; }
.stall-tags { display: flex; flex-wrap: wrap; gap: 5px; padding: 8px 12px 10px; }
.stall-tag { padding: 2px 6px; border-radius: 4px; background: var(--accent-tint); color: var(--accent-ink); font-size: 11px; }
.menu-scroll { display: block; margin-top: 12px; width: 100%; white-space: nowrap; }
.menu-scroll ::-webkit-scrollbar { display: none; }
.menu-strip { display: inline-flex; gap: 7px; padding: 0 12px 13px; }
.empty-state { padding: 30px 12px; border: 1px dashed var(--line); border-radius: 12px; color: var(--muted); text-align: center; }
.empty-title { display: block; }
.reset-button { display: inline-block; margin-top: 7px; padding: 5px 10px; color: var(--accent-ink); font-weight: 750; }
.bottom-nav { position: fixed; z-index: 10; right: 0; bottom: 0; left: 0; padding-bottom: env(safe-area-inset-bottom); border-top: 1px solid var(--line); background: var(--surface); }
.nav-items { position: relative; display: flex; max-width: 560px; margin: 0 auto; }
.nav-selection { position: absolute; top: 6px; left: 0; height: 28px; pointer-events: none; transition: transform 220ms cubic-bezier(.25,.8,.25,1); }
.nav-selection::before { display: block; width: 47px; height: 28px; margin: 0 auto; border-radius: 14px; background: var(--accent-tint); content: ''; }
.nav-instant { transition: none; }
.nav-item { position: relative; display: flex; flex: 1; min-height: 62px; flex-direction: column; align-items: center; justify-content: flex-start; gap: 2px; padding-top: 6px; color: var(--muted); font-size: 11px; }
.nav-item.current { color: var(--accent-ink); font-weight: 800; }
.nav-item.current .nav-icon { animation: tab-picked 230ms var(--ease-ui); }
@keyframes tab-picked { from { transform: scale(.84); } 60% { transform: scale(1.07); } to { transform: scale(1); } }
.nav-icon { display: flex; width: 47px; height: 28px; align-items: center; justify-content: center; font-size: 23px; }
.nav-dish { position: relative; width: 21px; height: 13px; border: 1.7px solid currentColor; border-radius: 14px 14px 3px 3px; }
.nav-dish::before, .nav-dish::after { position: absolute; content: ''; border-radius: 3px; background: currentColor; height: 2px; }
.nav-dish::before { inset: -5px 6px auto; }
.nav-dish::after { inset: auto -3px -5px; }
.nav-die { position: relative; width: 17px; height: 17px; border: 1.5px solid currentColor; border-radius: 5px; transform: rotate(-10deg); }
.nav-die::after { position: absolute; top: 6px; left: 6px; width: 2px; height: 2px; border-radius: 50%; background: currentColor; box-shadow: -3.5px -3.5px currentColor, 3.5px 3.5px currentColor; content: ''; }
@media (min-width: 700px) {
  .topbar-inner { min-height: 72px; padding: 0 25px; }
  .controls-shell { padding: 0 25px 16px; }
  .home-shell { padding: 9px 25px 85px; }
  .profile-page { padding-top: 17px; }
  .search-input { height: 46px; font-size: 15px; }
  .canteen-picker { min-height: 48px; padding: 0 16px; font-size: 14px; }
  .filters { flex-direction: row; flex-wrap: wrap; gap: 10px 20px; }
  .chip { font-size: 12px; }
  .results-title { font-size: 24px; }
  .result-grid { gap: 14px; }
  .results-heading { margin: 12px 1px 16px; }
  .chip { padding: 6px 11px; }
  .stall-list { align-items: start; }
  .stall-header { padding: 14px 14px 0; }
  .stall-image { width: 66px; height: 66px; flex-basis: 66px; }
  .stall-tags { padding: 9px 14px 11px; }
  .menu-strip { gap: 9px; padding: 0 14px 15px; }
}
@media (max-width: 699px) {
  .is-double .stall-header { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px; align-items: start; padding: 8px 8px 0; }
  .is-double .stall-image { grid-column: 1 / -1; width: 100%; height: 65px; }
  .is-double .stall-name { font-size: 15px; }
  .is-double .details-link { padding-top: 5px; }
  .is-double .details-link text:not(.ui-icon) { display: none; }
  .is-double .stall-tags { padding: 7px 8px 9px; }
  .is-double .menu-strip { padding-right: 8px; padding-left: 8px; }
}
@media (max-width: 350px) {
  .home-shell, .controls-shell { padding-right: 8px; padding-left: 8px; }
  .brand-context { font-size: 11px; padding-left: 7px; }
  .brand-name { font-size: 20px; }
  .brand-lockup { gap: 5px; }
  .filter-row { gap: 5px; }
  .chip-group { gap: 3px; }
  .result-action { padding: 3px 6px; gap: 4px; }
  .results-title { font-size: 18px; }
  .results-title-group { gap: 5px; }
  .chip { padding-right: 5px; padding-left: 5px; font-size: 11px; }
}
/* #ifdef H5 */
@media (orientation: landscape) {
  .topbar-inner, .controls-shell, .home-shell, .bottom-nav {
    padding-left: max(16px, env(safe-area-inset-left, 0px));
    padding-right: max(16px, env(safe-area-inset-right, 0px));
  }
}
@media (max-height: 430px) {
  .topbar-inner { min-height: 43px; }
  .controls-shell { padding-top: 5px; }
  .explorer { padding-block: 6px; }
  .filters { flex-flow: row wrap; gap: 4px 11px; margin-top: 4px; }
  .filter-row { min-width: 0; max-width: 100%; }
  .chip-group { flex-wrap: nowrap; overflow-x: auto; padding: 1px 4px; scrollbar-width: none; }
  .chip-group::-webkit-scrollbar { display: none; }
  .nav-item { min-height: 49px; padding-top: 3px; }
  .nav-selection { top: 3px; }
}
/* #endif */
@media (prefers-reduced-motion: reduce) {
  .nav-item.current .nav-icon, .canteen-options, .tab-content.from-left, .tab-content.from-right, .profile-in, .category-in { animation: none; }
  .back-top, .nav-selection, .sort-direction, .down-chevron, .chip, .chip::before { transition: none; }
  .topbar:active .back-top, .chip-before, .chip-after { transform: none; }
}
</style>
