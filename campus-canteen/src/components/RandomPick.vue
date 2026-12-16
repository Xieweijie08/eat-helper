<template>
  <view class="random-pick">
    <view class="pick-limit" aria-hidden="true" />
    <view class="pick-intro">
      <view class="pick-heading">
        <view>
          <text class="pick-title">随心吃</text>
          <text class="pick-hint">点亮想吃的口味，或直接摇骰子</text>
        </view>
        <image class="lucky-bowl" src="/static/lucky-bowl.svg" mode="aspectFit" aria-hidden="true" />
      </view>

      <view v-if="hasDiet" class="draw-diet-summary">
        <view class="draw-diet-counts" aria-live="polite">
          <text v-if="diet.avoid.length">已避开 {{ excludedCount }} 道</text>
          <text v-if="diet.prefer.length">喜好优先 {{ priorityCount }} 道</text>
        </view>
        <text v-if="diet.avoid.length" class="draw-diet-note">按菜名、品类和口味筛选。肉类及过敏原信息尚未核实，设置相关忌口后会排除配料不明的菜品。</text>
      </view>

      <view v-if="priorityItems.length" class="draw-priority">
        <text class="draw-priority-title">你的喜好</text>
        <view class="draw-priority-tags">
          <button v-for="item in priorityItems" :key="item.id" class="priority-tag press-feedback"
            :class="{ selected: isSelected(item) }" role="button" tabindex="0" :aria-pressed="isSelected(item)"
            @click="toggleTag(item)" @keydown.enter.prevent="toggleTag(item)" @keydown.space.prevent="toggleTag(item)">
            <text>{{ item.label }}</text>
          </button>
        </view>
      </view>
    </view>

    <view class="dice-stage" :class="{ 'is-alphabetic': alphabetic, 'is-floating': isCloudReady, 'leaving-tags': change, 'to-list': showList, 'changing-batch': change === 'batch' }" :style="stageStyle">
      <view class="sky" aria-hidden="true">
        <view class="track outer-track" />
        <view class="track inner-track" />
        <view v-for="n in 6" :key="n" :class="'twinkle twinkle-' + n" />
      </view>
      <view :key="alphabetic ? 'az' : batchIndex" class="tag-field" :class="{ 'tag-alphabet': alphabetic }">
        <view v-for="(item, index) in arrangedItems" :key="item.id" class="tag-shell"
          :class="{ 'tag-active': isSelected(item) }" :style="tagStyle(item.id, index)">
          <view class="swim-y">
            <button class="draw-tag press-feedback" role="button" tabindex="0" :aria-pressed="isSelected(item)"
              @click="toggleTag(item)" @keydown.enter.prevent="toggleTag(item)" @keydown.space.prevent="toggleTag(item)">
              <text class="draw-tag-face">{{ item.label }}</text>
            </button>
          </view>
        </view>
      </view>
      <button class="dice-button" role="button" tabindex="0" :aria-busy="rolling" :aria-label="result ? '再摇一次' : '摇骰子'"
        @click="roll" @keydown.enter.prevent="roll" @keydown.space.prevent="roll">
        <LuckyDie :face="face" :from="previousFace" :rolling="rolling" :duration="rollDuration"
          :reverse="drawCount % 2 === 1" @land="reveal" />
      </button>
    </view>

    <view class="pick-console">
      <view v-if="!result" class="pick-filters">
        <view class="tag-tools">
          <button v-if="!alphabetic && flavorItems.length > batchSize" class="order-tags batch-button press-feedback" :class="{ swapping: change === 'batch' }" role="button" tabindex="0"
            @click="nextBatch" @keydown.enter.prevent="nextBatch" @keydown.space.prevent="nextBatch">
            <UiIcon name="repeat" /><text>换一批</text>
          </button>
          <button v-if="selectedTags.length || budget" class="clear-tags press-feedback" role="button" tabindex="0" @click="clearTags"
            @keydown.enter.prevent="clearTags" @keydown.space.prevent="clearTags">
            <UiIcon name="close" />清空已选
          </button>
          <button class="order-tags toggle-order press-feedback" role="button" tabindex="0" :aria-pressed="showList"
            @click="toggleOrder" @keydown.enter.prevent="toggleOrder" @keydown.space.prevent="toggleOrder">
            <text v-if="!showList" class="az-mark">A–Z</text>
            <UiIcon v-else name="repeat" />
            <text>{{ showList ? '返回漂浮' : '全部标签' }}</text>
          </button>
        </view>
        <view v-if="budgetItems.length" class="budget-bar" role="group" aria-label="价格范围">
          <button v-for="item in budgetOptions" :key="item.id" class="budget-option press-feedback"
            :class="{ chosen: budgetId === item.id }" role="button" tabindex="0" :aria-label="item.description || item.label"
            :aria-pressed="budgetId === item.id" @click="toggleTag(item)" @keydown.enter.prevent="toggleTag(item)"
            @keydown.space.prevent="toggleTag(item)">{{ item.label }}</button>
        </view>
        <text v-if="noMatch" class="feedback-copy" role="status">{{ diet.avoid.length ? '没有匹配的菜，试试减少标签或放宽预算。忌口仍然生效。' : '没有匹配的菜，试试减少标签或放宽预算。' }}</text>
      </view>
      <button v-else :key="drawCount" class="draw-result" role="button" tabindex="0" :class="{ 'is-waiting': rolling }" aria-live="polite"
        @click="openResult" @keydown.enter.prevent="openResult" @keydown.space.prevent="openResult">
        <image class="draw-photo" :class="[dishTone(result), { 'result-tile': !result.image }]" :src="result.image || dishArt(result)" :mode="result.image ? 'aspectFill' : 'aspectFit'" />
        <view class="draw-result-body">
          <view class="draw-result-caption">就吃这道 <text v-if="resultPreferenceCount"> · 符合 {{ resultPreferenceCount }} 项喜好</text></view>
          <view class="dish-line"><text class="draw-result-name">{{ result.name }}</text><text class="draw-price">{{ dishPriceText(result) }}</text></view>
          <text class="draw-result-meta">{{ result.stall.canteen }} · {{ result.stall.name }}</text>
        </view>
        <UiIcon name="arrow-right" />
      </button>
      <view class="draw-actions">
        <button v-if="result" class="adjust press-feedback" role="button" tabindex="0" @click="resetDraw" @keydown.enter.prevent="resetDraw" @keydown.space.prevent="resetDraw">调整条件</button>
        <button class="draw-now press-feedback" role="button" tabindex="0" :aria-busy="rolling" aria-live="polite"
          @click="roll" @keydown.enter.prevent="roll" @keydown.space.prevent="roll">
          <view class="mini-die" aria-hidden="true" />
          <text>{{ rolling ? '正在摇骰…' : result ? '再摇一次' : '摇骰子' }}</text>
          <text v-if="!result" class="draw-count">{{ pool.length }} 道可抽</text>
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { dishes, stallsById } from '../data/catalog.js'
import { dishArt, dishTone } from '../data/dishArt.js'
import { dishPriceText } from '../data/canteen.js'
import { budgetsFor, makeDrawDishes, matchesDraw, randomDishByWindow } from '../data/draw.js'
import { floatLayout } from '../data/drawLayout.js'
import { preferenceGroups, preferenceScore, preferredDishes, respectsAvoidances } from '../data/diet.js'
import UiIcon from './UiIcon.vue'
import LuckyDie from './LuckyDie.vue'

const props = defineProps({
  initial: { type: Object, default: null },
  diet: { type: Object, required: true }
})
const emit = defineEmits(['open'])

const alphabetic = ref(props.initial?.alphabetic ?? false)
const selectedTags = ref(props.initial?.selectedTags ?? [])
const budgetId = ref(props.initial?.budgetId ?? '')
const drawDishes = computed(() => makeDrawDishes(dishes.value, stallsById.value))
const resultId = ref(props.initial?.resultId || '')
const result = computed(() => drawDishes.value.find(dish =>
  dish.id === resultId.value && respectsAvoidances(dish, props.diet.avoid)) || null)
const noMatch = ref(false)
const rolling = ref(false)
const face = ref(props.initial?.face ?? 5)
const drawCount = ref(0)
const previousFace = ref(face.value)
const cloud = ref(null)
const instance = getCurrentInstance()
const cloudSeed = (Math.random() * 4294967296) >>> 0
const rollDuration = 1120
let pendingId = ''
let timer
let layoutTimer
let changeTimer
let batchAdvance = 0
const change = ref('')
const showList = computed(() => change.value ? change.value === 'list' : alphabetic.value)

const eligibleDishes = computed(() => drawDishes.value.filter(dish => respectsAvoidances(dish, props.diet.avoid)))
const preferenceOptions = preferenceGroups.flatMap(group => group.options)
const priorityItems = computed(() => preferenceOptions
  .filter(option => props.diet.prefer.includes(option.id)
    && eligibleDishes.value.some(dish => preferenceScore(dish, [option.id])))
  .map(option => ({ id: 'priority-' + option.id, label: option.label, preferenceId: option.id }))
)
const favoriteTags = computed(() => new Map(priorityItems.value.map(item => [item.label, item.preferenceId])))
const batchSize = ref(12)
const batchIndex = ref(0)
const labelCounts = computed(() => {
  const counts = new Map()
  for (const dish of eligibleDishes.value) {
    for (const label of dish.labels) counts.set(label, (counts.get(label) || 0) + 1)
  }
  return counts
})
const eligibleLabels = computed(() => new Set(labelCounts.value.keys()))
const flavorItems = computed(() => [...eligibleLabels.value]
  .sort((a, b) => labelCounts.value.get(b) - labelCounts.value.get(a))
  .filter(label => !favoriteTags.value.has(label))
  .map(label => ({ id: 'food-' + label, label }))
)
const availableBudgets = computed(() => budgetsFor(eligibleDishes.value))
const budgetItems = computed(() => availableBudgets.value.map(budget => ({ ...budget, budget: true })))
const budgetOptions = computed(() => [
  { id: '', label: '不限', budget: true },
  ...budgetItems.value.map(item => ({
    ...item, label: ({ 'under-10': '≤¥10', 'over-20': '>¥20' })[item.id] || item.label
  }))
])
// Start moving the die and the outgoing chips immediately. Keep the old
// nodes alive for the short exit, then measure the new labels just once.
function finishChange() {
  if (change.value === 'batch') {
    const pages = Math.max(1, Math.ceil(flavorItems.value.length / batchSize.value))
    batchIndex.value = (batchIndex.value + batchAdvance) % pages
  } else {
    alphabetic.value = showList.value
  }
  change.value = ''
  batchAdvance = 0
}

function startChange(target) {
  clearTimeout(changeTimer)
  change.value = target
  // #ifdef H5
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finishChange()
    return
  }
  // #endif
  changeTimer = setTimeout(finishChange, 160)
}

function nextBatch() {
  if (showList.value) return
  batchAdvance++
  if (change.value !== 'batch') startChange('batch')
}

function toggleOrder() {
  const target = !showList.value
  batchAdvance = 0
  if (target === alphabetic.value) {
    clearTimeout(changeTimer)
    change.value = ''
    return
  }
  startChange(target ? 'list' : 'cloud')
}

const arrangedItems = computed(() => {
  const options = flavorItems.value
  if (alphabetic.value) return options.slice().sort((a, b) => a.label.localeCompare(b.label, 'zh-CN-u-co-pinyin'))
  const size = batchSize.value
  const start = (batchIndex.value * size) % (options.length || 1)
  const batch = [...options.slice(start), ...options.slice(0, start)].slice(0, size)
  const pinned = options.filter(item => !batch.includes(item) && selectedTags.value.includes(item.label))
  // Replace unselected tail items first so every active filter remains visible.
  for (let i = batch.length - 1; i >= 0 && pinned.length; i--) {
    if (!selectedTags.value.includes(batch[i].label)) batch[i] = pinned.pop()
  }
  return [...batch, ...pinned]
})
const isCloudReady = computed(() => !alphabetic.value && Boolean(cloud.value)
  && arrangedItems.value.every(item => cloud.value.placements[item.id])
)
const stageStyle = computed(() => {
  const geometry = cloud.value
  return geometry ? {
    '--room-height': geometry.height + 'px',
    '--float-scale': geometry.centerWidth / 220
  } : {}
})
const budget = computed(() => availableBudgets.value.find(item => item.id === budgetId.value))
const selectedPreferences = computed(() => selectedTags.value.map(tag => favoriteTags.value.get(tag)).filter(Boolean))
const selectedFlavors = computed(() => selectedTags.value.filter(tag => !favoriteTags.value.has(tag)))
const tagMatches = computed(() => drawDishes.value.filter(dish => matchesDraw(dish, selectedFlavors.value, budget.value)
  && (!selectedPreferences.value.length || preferenceScore(dish, selectedPreferences.value) === selectedPreferences.value.length)
))
const pool = computed(() => {
  const eligible = new Set(eligibleDishes.value)
  return tagMatches.value.filter(dish => eligible.has(dish))
})
const priorityPool = computed(() => preferredDishes(pool.value, props.diet.prefer))
const priorityCount = computed(() => {
  const first = priorityPool.value[0]
  return first && preferenceScore(first, props.diet.prefer) ? priorityPool.value.length : 0
})
const excludedCount = computed(() => tagMatches.value.length - pool.value.length)
const hasDiet = computed(() => props.diet.avoid.length || props.diet.prefer.length)
const resultPreferenceCount = computed(() => result.value ? preferenceScore(result.value, props.diet.prefer) : 0)

function tagStyle(id, index) {
  if (alphabetic.value) return { '--lag': Math.min(index, 25) * 5 + 'ms' }
  if (!isCloudReady.value) return {}
  const spot = cloud.value.placements[id]
  return {
    left: spot.left + 'px',
    top: spot.top + 'px',
    '--dx': spot.x + 'px',
    '--dy': spot.y + 'px',
    '--bend-x': (spot.x * spot.turnX).toFixed(2) + 'px',
    '--bend-y': (spot.y * spot.turnY).toFixed(2) + 'px',
    '--time-x': spot.timeX + 'ms',
    '--time-y': spot.timeY + 'ms',
    '--phase-x': spot.phaseX + 'ms',
    '--phase-y': spot.phaseY + 'ms',
    '--lag': spot.lag + 'ms',
    '--in-x': spot.inX + 'px',
    '--in-y': spot.inY + 'px'
  }
}

function measureCloud() {
  if (alphabetic.value) return
  const items = arrangedItems.value
  const itemIds = items.map(item => item.id).join('|')
  const query = uni.createSelectorQuery().in(instance.proxy)
  query.select('.dice-stage').boundingClientRect()
  query.selectAll('.tag-shell').boundingClientRect()
  query.select('.pick-limit').boundingClientRect()
  query.select('.random-pick').boundingClientRect()
  query.exec(([stage, buttons, limit, panel]) => {
    if (alphabetic.value || itemIds !== arrangedItems.value.map(item => item.id).join('|') || !stage?.width || !limit || !panel || buttons?.length !== items.length) return

    const width = stage.width
    const height = Math.max(198, Math.floor(stage.height + limit.height - panel.height))
    const size = height < 222 ? 6 : height < 293 ? 8 : height < 365 ? 10 : 12
    if (size !== batchSize.value) {
      batchSize.value = size
      nextTick(measureCloud)
      return
    }
    const dimensions = buttons.map((button, index) => ({
      id: items[index].id,
      width: button.width,
      height: button.height
    }))
    cloud.value = floatLayout(dimensions, width, height, cloudSeed ^ Math.imul(batchIndex.value, 0x9e3779b9))
  })
}

function scheduleCloud() {
  clearTimeout(layoutTimer)
  layoutTimer = setTimeout(measureCloud, 80)
}

function isSelected(item) {
  return item.budget ? budgetId.value === item.id : selectedTags.value.includes(item.label)
}

function resetDraw() {
  clearTimeout(timer)
  pendingId = ''
  rolling.value = false
  resultId.value = ''
  noMatch.value = false
}

function toggleTag(item) {
  if (item.budget) budgetId.value = isSelected(item) ? '' : item.id
  else if (isSelected(item)) selectedTags.value = selectedTags.value.filter(tag => tag !== item.label)
  else selectedTags.value = [...selectedTags.value, item.label]
  resetDraw()
}

function clearTags() {
  selectedTags.value = []
  budgetId.value = ''
  resetDraw()
}

function openResult() {
  if (!result.value || rolling.value) return
  emit('open', result.value.stallId, result.value.id, {
    alphabetic: alphabetic.value,
    selectedTags: selectedTags.value.slice(),
    budgetId: budgetId.value,
    resultId: result.value.id,
    face: face.value
  })
}

function roll() {
  if (rolling.value) return

  const next = randomDishByWindow(priorityPool.value)
  if (!next) {
    noMatch.value = true
    nextTick(showOutcome)
    return
  }

  previousFace.value = face.value
  face.value = Math.floor(Math.random() * 6) + 1

  pendingId = next.id
  noMatch.value = false

  // #ifdef H5
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    reveal()
    return
  }
  // #endif
  rolling.value = true
  // Some WebViews suspend animation events when the app is backgrounded.
  timer = setTimeout(reveal, rollDuration + 120)
}

function reveal() {
  if (!pendingId) return
  clearTimeout(timer)
  rolling.value = false
  drawCount.value++
  resultId.value = pendingId
  pendingId = ''
  nextTick(showOutcome)
}

// Measure the untransformed container, not the card while it is entering.
function showOutcome() {
  const query = uni.createSelectorQuery().in(instance.proxy)
  query.select('.random-pick').boundingClientRect()
  query.selectViewport().scrollOffset()
  query.exec(([panel, viewport]) => {
    if (!panel || !viewport || (!result.value && !noMatch.value) || rolling.value) return
    const info = uni.getWindowInfo()
    const bottom = info.windowHeight - 76 - (info.safeAreaInsets?.bottom || 0)
    if (panel.bottom <= bottom) return
    let duration = 270
    // #ifdef H5
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) duration = 0
    // #endif
    uni.pageScrollTo({ scrollTop: Math.ceil(viewport.scrollTop + panel.bottom - bottom), duration })
  })
}

onMounted(() => {
  nextTick(measureCloud)
  // #ifdef H5
  window.addEventListener('resize', scheduleCloud)
  // #endif
  // #ifndef H5
  uni.onWindowResize?.(scheduleCloud)
  // #endif
})
watch(() => [alphabetic.value, ...arrangedItems.value.map(item => item.id)].join('|'), () => nextTick(measureCloud))
watch([eligibleLabels, favoriteTags, availableBudgets], () => {
  selectedTags.value = selectedTags.value.filter(tag => eligibleLabels.value.has(tag) || favoriteTags.value.has(tag))
  if (!budget.value) budgetId.value = ''
}, { immediate: true })
watch(() => props.diet.avoid.join(','), resetDraw)
watch([() => Boolean(result.value), noMatch], () => nextTick(measureCloud))
onBeforeUnmount(() => {
  pendingId = ''
  clearTimeout(timer)
  clearTimeout(changeTimer)
  clearTimeout(layoutTimer)
  // #ifdef H5
  window.removeEventListener('resize', scheduleCloud)
  // #endif
  // #ifndef H5
  uni.offWindowResize?.(scheduleCloud)
  // #endif
})
</script>

<style scoped>
.random-pick {
  --viewport: 100vh;
  --chrome: 149px;
  --available: calc(var(--viewport) - var(--chrome) - var(--status-gap, 0px) - env(safe-area-inset-bottom, 0px));
  position: relative;
  max-width: 700px;
  margin: 0 auto;
  min-height: var(--available);
  display: flex;
  flex-direction: column;
}
@supports (height: 100dvh) { .random-pick { --viewport: 100dvh; } }
.pick-limit { position: absolute; height: var(--available); width: 0; pointer-events: none; }
.pick-heading { display: flex; align-items: center; justify-content: space-between; gap: 4px; padding: 5px 6px 7px; }
.pick-title, .pick-hint { display: block; }
.pick-title { position: relative; width: max-content; color: var(--ink); font-size: 32px; font-weight: 900; line-height: 1.25; letter-spacing: -1px; }
.pick-title::after { content: ''; position: absolute; right: -15px; top: 5px; width: 9px; height: 9px; background: var(--accent-main); border-radius: 56% 12% 56% 12%; transform: rotate(-8deg); }
.pick-hint { margin-top: 6px; color: var(--muted); font-size: 13px; }
.lucky-bowl { width: 105px; height: 83px; transform: rotate(-7deg); }
.draw-diet-summary { display: grid; gap: 4px; margin: -2px 1px 9px; }
.draw-diet-counts { display: flex; flex-wrap: wrap; gap: 5px 8px; color: var(--accent-ink); font-size: 12px; font-weight: 720; }
.draw-diet-counts text { padding: 2px 6px; border-radius: 5px; background: var(--accent-tint); }
.draw-diet-note { color: var(--muted); font-size: 11px; }
.draw-priority { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 9px; padding: 8px 9px; margin: 0 0 9px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface-alt); }
.draw-priority-title { color: var(--accent-ink); font-size: 12px; font-weight: 750; }
.draw-priority-tags { display: flex; min-width: 0; flex-wrap: wrap; gap: 6px; }
.priority-tag { min-height: 32px; padding: 4px 9px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); color: var(--accent-ink); font-size: 12px; font-weight: 700; }
.priority-tag.selected { border-color: var(--accent-ink); background: var(--accent-tint); }
.dice-stage {
  --center-width: 220px;
  --die-size: 106px;
  --float-scale: .8;
  --list-scale: .82;
  --list-size: calc(var(--center-width) * var(--list-scale));
  --room-height: 242px;
  position: relative;
  min-height: 214px;
  flex: 1 0 auto;
  isolation: isolate;
}
.dice-stage.is-floating { min-height: var(--room-height); }
.sky, .track, .twinkle { position: absolute; pointer-events: none; }
.sky {
  inset: 0;
  height: 100%;
  transition: height 350ms cubic-bezier(.22,.8,.24,1);
  overflow: hidden;
  background: radial-gradient(ellipse closest-side at 50% 52%, var(--accent-tint), transparent 100%);
}
.track {
  top: 50%; left: 50%; transform: translate(-50%, -50%);
  border-radius: 50%;
  border: 1px dashed var(--accent-ink);
  opacity: .2;
}
.inner-track { width: 77%; height: 69%; max-width: 450px; max-height: 450px; }
.outer-track { width: 97%; height: 90%; opacity: .12; border-style: solid; max-width: 610px; }
.twinkle { width: 12px; height: 12px; background: var(--accent-ink); opacity: .62; clip-path: polygon(50% 0,61% 38%,100% 50%,61% 62%,50% 100%,39% 62%,0 50%,39% 38%); }
.twinkle-1 { left: 30%; top: 17%; }
.twinkle-2 { left: 69%; top: 78%; }
.twinkle-3, .twinkle-4 { background: #ffb033; width: 17px; height: 17px; }
.twinkle-3 { left: 22%; top: 70%; }
.twinkle-4 { right: 24%; top: 21%; }
.twinkle-5, .twinkle-6 { width: 5px; height: 5px; border-radius: 50%; clip-path: none; }
.twinkle-5 { top: 25%; left: 49%; }
.twinkle-6 { bottom: 26%; left: 43%; }
.tag-field { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; }
.dice-stage:not(.is-alphabetic) .tag-field { position: absolute; inset: 0; visibility: hidden; pointer-events: none; }
.dice-stage.is-floating .tag-field { display: block; visibility: visible; }
.tag-shell { flex: 0 0 auto; width: max-content; max-width: 134px; }
.is-floating .tag-shell {
  position: absolute;
  pointer-events: auto;
  animation: swim-x var(--time-x) ease-in-out var(--phase-x) infinite;
}
.is-floating .swim-y { animation: swim-y var(--time-y) ease-in-out var(--phase-y) infinite; }
@keyframes swim-x {
  0%, 100% { transform: translate3d(calc(-1 * var(--dx)),0,0); }
  25% { transform: translate3d(var(--bend-x),0,0); }
  43% { transform: translate3d(calc(-.68 * var(--dx)),0,0); }
  74% { transform: translate3d(var(--dx),0,0); }
}
@keyframes swim-y {
  0%, 100% { transform: translate3d(0,var(--dy),0); }
  32% { transform: translate3d(0,calc(-1 * var(--dy)),0); }
  59% { transform: translate3d(0,calc(.73 * var(--dy)),0); }
  79% { transform: translate3d(0,var(--bend-y),0); }
}
.is-floating .tag-active, .is-floating .tag-active .swim-y,
.is-floating .tag-shell:active, .is-floating .tag-shell:active .swim-y,
.is-floating .tag-shell:focus-within, .is-floating .tag-shell:focus-within .swim-y {
  animation-play-state: paused;
}
@media (hover: hover) {
  .is-floating .tag-shell:hover, .is-floating .tag-shell:hover .swim-y { animation-play-state: paused; }
}
.draw-tag { display: block; width: 100%; overflow: visible; border-radius: 22px; color: var(--ink); font-size: 14px; font-weight: 650; white-space: nowrap; }
.draw-tag-face {
  display: block; padding: 0 13px; height: 38px; line-height: 36px;
  overflow: hidden; text-overflow: ellipsis; border-radius: inherit; border: 1px solid var(--line);
  background: var(--surface); box-shadow: var(--chip-shadow);
  transition: color 160ms, background-color 160ms, border-color 160ms;
}
.tag-active .draw-tag-face, .priority-tag.selected { color: var(--surface); background: var(--accent-ink); border-color: var(--accent-ink); }
.is-floating .draw-tag-face { animation: join-orbit 315ms var(--ease-ui) var(--lag) backwards; }
.tag-alphabet .draw-tag-face { animation: join-list 260ms var(--ease-ui) var(--lag) backwards; box-shadow: none; }
.leaving-tags .draw-tag-face { animation: leave-field 125ms ease-in calc(var(--lag) * .26) both; }
.changing-batch .draw-tag-face { animation-name: leave-orbit; }
.leaving-tags .tag-field .tag-shell { pointer-events: none; }
.batch-button.swapping .ui-icon { animation: turn-page 230ms var(--ease-ui); }
@keyframes turn-page { to { transform: rotate(180deg); } }
@keyframes join-orbit {
  from { opacity: 0; transform: translate3d(var(--in-x),var(--in-y),0) scale(.76); }
  68% { opacity: 1; transform: scale(1.024); }
  to { transform: none; }
}
@keyframes leave-orbit {
  to { opacity: 0; transform: translate3d(calc(-.8 * var(--in-x)),calc(-.8 * var(--in-y)),0) scale(.78); }
}
@keyframes leave-field {
  to { opacity: 0; transform: translateY(9px) scale(.84); }
}
@keyframes join-list {
  from { opacity: 0; transform: translate3d(0,17px,0) scale(.92); }
  to { opacity: 1; transform: none; }
}
/* Both modes keep a single mounted 3D scene. Its outer button moves
   independently of the inner tumble, so changing mode never resets a roll. */
.dice-button {
  position: absolute; top: 50%; left: 50%; display: block;
  width: var(--center-width); height: var(--center-width);
  transform: translate(-50%,-50%) scale(var(--float-scale));
  transition: transform 350ms cubic-bezier(.22,.8,.24,1), top 350ms cubic-bezier(.22,.8,.24,1);
  overflow: visible; border-radius: 50%;
}
.dice-stage.is-alphabetic { min-height: calc(var(--list-size) + 110px); }
.to-list .sky { height: var(--list-size); }
.to-list .dice-button { top: calc(.5 * var(--list-size)); transform: translate(-50%,-50%) scale(var(--list-scale)); }
.tag-alphabet {
  position: absolute;
  inset: var(--list-size) 0 0;
  overscroll-behavior-y: contain;
  width: 100%; padding: 6px; overflow-y: auto; scrollbar-width: none; align-content: flex-start;
}
.tag-alphabet::-webkit-scrollbar { display: none; }
.pick-console { padding: 5px 2px 0; }
.tag-tools, .order-tags, .clear-tags, .draw-actions, .draw-now, .budget-bar, .draw-result, .dish-line { display: flex; align-items: center; }
.tag-tools { justify-content: space-between; gap: 4px; margin: 0 3px 7px; }
.order-tags, .clear-tags { min-height: 38px; gap: 5px; font-size: 13px; font-weight: 680; color: var(--muted); }
.toggle-order { margin-left: auto; }
.clear-tags { margin-left: auto; color: var(--accent-ink); }
.order-tags .ui-icon, .clear-tags .ui-icon { font-size: 17px; color: var(--accent-ink); }
.az-mark { font-weight: 850; color: var(--accent-ink); font-size: 12px; }
.budget-bar { padding: 4px; border-radius: 16px; background: var(--surface); border: 1px solid var(--line); }
.budget-option, .adjust { display: flex; align-items: center; justify-content: center; }
.budget-option { min-width: 0; flex: 1; min-height: 36px; border-radius: 12px; font-size: 13px; font-weight: 650; color: var(--muted); transition: background-color 150ms, color 150ms; }
.budget-option.chosen { background: var(--accent-tint); color: var(--accent-ink); font-weight: 800; }
.feedback-copy { display: block; padding: 6px 2px 0; color: var(--price-ink); font-size: 12px; }
.draw-actions { gap: 10px; margin-top: 12px; }
.draw-now, .adjust { min-height: 54px; border-radius: 18px; font-weight: 800; font-size: 17px; }
.draw-now { flex: 1; gap: 10px; justify-content: center; background: var(--accent-ink); color: var(--surface); box-shadow: var(--chip-shadow); }
.draw-count { font-weight: 600; font-size: 13px; opacity: .94; line-height: 1.1; padding-left: 12px; border-left: 1px solid currentColor; }
.mini-die { width: 18px; height: 18px; position: relative; border: 2px solid currentColor; border-radius: 5px; transform: rotate(-13deg); }
.mini-die::after { position: absolute; content: ''; top: 5.5px; left: 5.5px; height: 3px; width: 3px; background: currentColor; border-radius: 50%; box-shadow: -4px -4px currentColor, 4px 4px currentColor; }
.adjust { padding: 0 19px; font-size: 15px; background: var(--accent-tint); color: var(--accent-ink); }
.draw-result { width: 100%; min-height: 91px; gap: 11px; padding: 9px 12px 9px 9px; text-align: left; border: 1px solid var(--line); border-radius: 20px; background: var(--surface); box-shadow: var(--card-shadow); white-space: normal; animation: reveal-dish 340ms var(--ease-ui); transition: opacity 160ms ease; }
@keyframes reveal-dish { from { opacity: 0; transform: translateY(9px) scale(.96); } to { opacity: 1; transform: none; } }
.draw-result.is-waiting { opacity: .48; pointer-events: none; }
.draw-photo { width: 71px; height: 71px; flex: 0 0 71px; background: var(--image-bg); border-radius: 14px; }
.result-tile { padding: 4px; background: var(--food-bg); }
.draw-result-body { min-width: 0; flex: 1; }
.draw-result-caption { color: var(--accent-ink); font-size: 12px; font-weight: 700; }
.dish-line { flex-wrap: wrap; gap: 0 8px; }
.draw-result-name { font-size: 18px; font-weight: 820; overflow-wrap: anywhere; }
.draw-result .ui-icon { font-size: 18px; color: var(--muted); }
.draw-result-meta { font-size: 12px; color: var(--muted); }
.draw-price { color: var(--price-ink); font-size: 16px; font-weight: 800; }
@media (min-width: 700px) {
  .random-pick { --chrome: 167px; }
  .draw-tag-face { height: 42px; padding: 0 18px; line-height: 40px; }
  .draw-tag { font-size: 15px; }
  .pick-console { width: 100%; max-width: 540px; margin: 0 auto; }
}
@media (min-height: 920px) { .dice-stage { --list-scale: .96; } }
@media (max-height: 730px) {
  .dice-stage { --list-scale: .63; }
  .lucky-bowl { width: 82px; height: 61px; }
  .pick-heading { padding-top: 0; }
  .pick-title { font-size: 26px; }
  .pick-hint { margin-top: 2px; }
  .draw-actions { margin-top: 8px; }
  .draw-now, .adjust { min-height: 46px; }
  .draw-tag-face { height: 34px; line-height: 32px; }
  .tag-tools { margin-bottom: 2px; }
  .budget-option { min-height: 32px; }
}
@media (max-width: 365px) {
  .lucky-bowl { width: 78px; }
  .pick-hint, .order-tags, .clear-tags, .budget-option { font-size: 12px; }
  .draw-tag { font-size: 13px; }
  .draw-tag-face { padding: 0 10px; }
  .draw-count { font-size: 12px; }
}
@media (max-height: 605px) {
  .pick-heading { padding-bottom: 2px; }
  .lucky-bowl { height: 49px; width: 71px; }
  .pick-title { font-size: 22px; }
  .pick-hint { font-size: 12px; }
  .tag-tools { margin-bottom: 0; }
  .order-tags, .clear-tags { min-height: 33px; }
  .draw-tag-face { height: 31px; line-height: 29px; padding: 0 9px; }
  .draw-result { padding: 6px 8px; min-height: 77px; gap: 6px; }
  .draw-photo { height: 58px; width: 58px; flex-basis: 58px; }
  .draw-result-name, .draw-price { font-size: 15px; }
  .draw-result-caption, .draw-result-meta { font-size: 11px; }
  .dice-stage { --list-scale: .46; }
}
@media (max-height: 430px) {
  .random-pick { --chrome: 119px; }
  .pick-heading { display: none; }
}
@media (orientation: landscape) and (min-width: 555px) and (max-height: 590px) {
  .random-pick {
    max-width: 790px;
    display: grid;
    grid-template-columns: minmax(0,1fr) minmax(256px, 43%);
    grid-template-rows: 1fr 1fr;
    column-gap: 12px;
  }
  .pick-intro { grid-column: 2; grid-row: 1; align-self: end; }
  .pick-heading { display: flex; padding: 0; }
  .pick-title { font-size: 21px; }
  .pick-hint { font-size: 12px; }
  .lucky-bowl { height: 51px; width: 73px; }
  .dice-stage { grid-area: 1 / 1 / 3 / 2; min-height: 198px; }
  .dice-stage { --list-scale: .4; }
  .draw-tag { font-size: 12px; }
  .draw-tag-face { height: 29px; line-height: 27px; padding: 0 8px; }
  .pick-console { grid-area: 2 / 2 / 3 / 3; align-self: start; min-width: 0; }
  .order-tags, .clear-tags, .budget-option { font-size: 11px; }
  .order-tags, .clear-tags { gap: 2px; }
  .draw-now, .adjust { font-size: 15px; min-height: 42px; }
  .draw-count { font-size: 12px; }
  .tag-alphabet { min-height: 100px; }
}
@media (orientation: landscape) and (min-width: 555px) and (max-height: 450px) {
  .random-pick { grid-template-rows: 1fr auto; }
}
/* #ifdef MP-WEIXIN */
.random-pick { --chrome: 131px; }
/* #endif */
@media (prefers-reduced-motion: reduce) {
  .is-floating .draw-tag-face, .is-floating .tag-shell, .is-floating .swim-y,
  .tag-alphabet .draw-tag-face, .leaving-tags .draw-tag-face, .batch-button.swapping .ui-icon,
  .draw-result { animation: none; }
  .draw-tag-face, .budget-option, .sky, .dice-button { transition: none; }
}
</style>
