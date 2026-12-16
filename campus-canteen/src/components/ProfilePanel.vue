<template>
  <view class="profile">
    <text class="profile-heading">我的</text>
    <view class="profile-hero">
      <view class="profile-info">
        <view class="profile-avatar">
          <text v-if="personal.name">{{ personal.name.slice(0, 1) }}</text>
          <image v-else class="avatar-art" src="/static/lucky-bowl.svg" mode="aspectFit" aria-hidden="true" />
        </view>
        <view class="profile-copy">
          <text class="profile-name">{{ personal.name || '校园食客' }}</text>
          <text class="profile-subtitle">{{ personal.department || '本机个人资料' }}</text>
        </view>
        <button class="edit-profile press-feedback" role="button" tabindex="0"
          @click="openSheet('profile', $event)" @keydown.enter.prevent="openSheet('profile', $event)"
          @keydown.space.prevent="openSheet('profile', $event)">
          <UiIcon name="edit" /><text>编辑</text>
        </button>
      </view>
      <view class="profile-activity">
        <RippleButton v-for="item in activity" :key="item.id" class="activity-item" @click="openSheet(item.id, $event)">
          <text class="activity-number">{{ item.count }}</text>
          <view class="activity-label"><UiIcon :name="item.icon" />{{ item.label }}</view>
        </RippleButton>
      </view>
    </view>
    <view class="profile-grid">
      <RippleButton v-for="item in settings" :key="item.id" :class="['feature-card', item.id]"
        @click="openSheet(item.id, $event)">
        <view class="feature-top"><UiIcon :name="item.icon" /></view>
        <view class="feature-copy">
          <text class="feature-title">{{ item.label }}</text>
          <text class="feature-detail">{{ item.detail }}</text>
        </view>
        <image v-if="item.id === 'diet'" class="feature-art" src="/static/food/greens.svg" mode="aspectFit" aria-hidden="true" />
        <view v-if="item.id === 'theme'" class="palette" aria-hidden="true"><view /><view /><view /></view>
        <UiIcon name="arrow-right" class="feature-arrow" />
      </RippleButton>
    </view>

    <view v-if="section" class="profile-overlay" :class="{ leaving }" @keydown="handleSheetKeys">
      <view class="sheet-backdrop" @click="closeSheet" @touchmove.stop.prevent />
      <view class="profile-sheet" role="dialog" aria-modal="true" :aria-label="sheetTitle">
        <view class="sheet-handle" />
        <view class="sheet-header">
          <text class="sheet-title">{{ sheetTitle }}</text>
          <button class="sheet-close press-feedback" aria-label="关闭" role="button" tabindex="0"
            @click="closeSheet" @keydown.enter.prevent="closeSheet" @keydown.space.prevent="closeSheet">
            <UiIcon name="close" />
          </button>
        </view>
        <scroll-view class="sheet-scroll" :class="{ 'sheet-tall': ['theme', 'diet', 'contribute'].includes(section) || entries.length > 5 }" scroll-y :show-scrollbar="false">
          <view class="sheet-body">
            <ThemeSettings v-if="section === 'theme'" :personal="personal" @apply="applyTheme" />
            <DietPreferences v-else-if="section === 'diet'" :diet="personal.diet" @change="saveDiet" />
            <ContributionPanel v-else-if="section === 'contribute'" />

            <view v-else-if="section === 'profile'" class="profile-form">
              <view class="form-row">
                <text>昵称</text><input v-model="name" aria-label="昵称" maxlength="20" placeholder="输入昵称" />
              </view>
              <view class="form-row">
                <text>学院</text><input v-model="department" aria-label="学院" maxlength="30" placeholder="输入学院（选填）" />
              </view>
              <button class="save-profile press-feedback" role="button" tabindex="0" @click="saveProfile"
                @keydown.enter.prevent="saveProfile" @keydown.space.prevent="saveProfile">保存资料</button>
            </view>

            <view v-else-if="section === 'certification'" class="sheet-message">
              <view class="message-icon"><UiIcon name="badge" /></view>
              <text class="message-title">未认证</text>
              <text class="message-detail">接入校方认证服务后，可使用校方账号完成认证。</text>
            </view>

            <view v-else-if="entries.length" class="entry-list">
              <button v-for="item in entries" :key="item.kind + ':' + item.id" class="profile-entry" role="button" tabindex="0"
                @click="openEntry(item)" @keydown.enter.prevent="openEntry(item)" @keydown.space.prevent="openEntry(item)">
                <image v-if="item.image" class="entry-image" :src="item.image" mode="aspectFill" />
                <view v-else class="entry-image photo-placeholder">待补照片</view>
                <view class="entry-body">
                  <text class="entry-title">{{ item.title }}</text>
                  <text class="entry-meta">{{ item.detail }}</text>
                  <text v-if="item.note" class="entry-note">{{ item.note }}</text>
                </view>
                <UiIcon name="arrow-right" class="entry-arrow" />
              </button>
            </view>
            <view v-else class="sheet-message">
              <view class="message-icon"><UiIcon :name="activeSection.icon" /></view>
              <text class="message-title">{{ activeSection.empty }}</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { dishArt } from '../data/dishArt.js'
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { dishPriceText, stallLocation } from '../data/canteen.js'
import { dishesById, stallsById } from '../data/catalog.js'
import { themeLabel } from '../data/appearance.js'
import DietPreferences from './DietPreferences.vue'
import ContributionPanel from './ContributionPanel.vue'
import RippleButton from './RippleButton.vue'
import ThemeSettings from './ThemeSettings.vue'
import UiIcon from './UiIcon.vue'

const props = defineProps({
  personal: { type: Object, required: true },
  reviews: { type: Object, required: true }
})
const emit = defineEmits(['update', 'open', 'theme-change'])
const name = ref('')
const department = ref('')
const section = ref('')
const leaving = ref(false)
let closeTimer
let trigger

const sections = computed(() => [
  { id: 'diet', label: '忌口与喜好', icon: 'check', detail: props.personal.diet.avoid.length + ' 项忌口 · ' + props.personal.diet.prefer.length + ' 项喜好' },
  { id: 'contribute', label: '补充食堂信息', icon: 'plus', detail: '上传照片或菜单' },
  { id: 'favorites', label: '收藏', icon: 'heart', count: props.personal.favorites.filter(toEntry).length, empty: '还没有收藏的菜品或窗口' },
  { id: 'visits', label: '足迹', icon: 'pin', count: props.personal.visits.filter(toEntry).length, empty: '还没有浏览记录' },
  { id: 'reviews', label: '历史评价', icon: 'edit', count: Object.keys(props.reviews).filter(id => stallsById.value[id]).length, empty: '还没有写过评价' },
  { id: 'certification', label: '学号认证', icon: 'badge', detail: '未认证' },
  { id: 'theme', label: '主题设置', icon: 'palette', detail: themeLabel(props.personal.theme) + ' · ' + (props.personal.mode === 'dark' ? '暗色' : '浅色') }
])
const activity = computed(() => sections.value.filter(item => item.count != null))
const settings = computed(() => sections.value.filter(item => item.count == null))
const activeSection = computed(() => sections.value.find(item => item.id === section.value))
const sheetTitle = computed(() => section.value === 'profile' ? '编辑资料' : activeSection.value?.label)

const entries = computed(() => {
  if (section.value === 'reviews') {
    return Object.entries(props.reviews).sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0))
      .map(([id, review]) => toEntry({ kind: 'stall', id, note: review.text, detail: '★ ' + review.rating + ' · ' + review.date }))
      .filter(Boolean)
  }
  if (section.value !== 'favorites' && section.value !== 'visits') return []
  return props.personal[section.value].map(toEntry).filter(Boolean)
})

function toEntry(item) {
  const dish = item.kind === 'dish' ? dishesById.value[item.id] : null
  const stall = stallsById.value[dish ? dish.stallId : item.id]
  if (!stall) return null

  return {
    ...item,
    stallId: stall.id,
    title: dish ? dish.name : stall.name,
    image: dish ? dish.image || dishArt(dish) : stall.image,
    detail: item.detail || (dish ? (stall.kind === 'category' ? stall.canteen : stall.name) + ' · ' + dishPriceText(dish) : stallLocation(stall)),
    note: item.note || (item.at ? '浏览于 ' + new Date(item.at).toLocaleDateString('zh-CN') : '')
  }
}

function openSheet(target, event) {
  clearTimeout(closeTimer)
  leaving.value = false
  if (target === 'profile') {
    name.value = props.personal.name
    department.value = props.personal.department
  }
  section.value = target
  // #ifdef H5
  trigger = event?.target?.closest?.('uni-button, button')
  nextTick(() => document.querySelector('.sheet-close')?.focus({ preventScroll: true }))
  // #endif
}

function clearSheet(restoreFocus = true) {
  section.value = ''
  leaving.value = false
  // #ifdef H5
  if (restoreFocus) nextTick(() => trigger?.focus({ preventScroll: true }))
  // #endif
}

function closeSheet() {
  if (leaving.value) return
  // #ifdef H5
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    clearSheet()
    return
  }
  // #endif
  leaving.value = true
  closeTimer = setTimeout(clearSheet, 200)
}

function handleSheetKeys(event) {
  // #ifdef H5
  if (event.key === 'Escape') {
    event.preventDefault()
    closeSheet()
  }
  if (event.key !== 'Tab') return

  const focusable = [...document.querySelectorAll('.profile-sheet [tabindex="0"], .profile-sheet input, .profile-sheet textarea')]
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last?.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first?.focus()
  }
  // #endif
}

function saveProfile() {
  emit('update', { name: name.value.trim(), department: department.value.trim() })
  closeSheet()
}

function applyTheme(changes, event) {
  emit('theme-change', changes, event)
}

function saveDiet(diet) {
  emit('update', { diet })
}

function openEntry(item) {
  clearSheet(false)
  emit('open', item.stallId, item.kind === 'dish' ? item.id : undefined)
}

onBeforeUnmount(() => clearTimeout(closeTimer))
</script>

<style scoped>
.profile { max-width: 680px; margin: 0 auto; }
.profile-heading { display: block; margin: 2px 4px 13px; font-size: 28px; font-weight: 850; letter-spacing: -.5px; line-height: 1.3; }
.profile-hero { padding: 20px 16px 12px; border: 1px solid var(--line); border-radius: 24px; background: linear-gradient(145deg,var(--accent-tint),var(--surface) 85%); box-shadow: var(--card-shadow); }
.profile-info { display: flex; align-items: center; gap: 11px; }
.profile-avatar { display: grid; place-items: center; flex: 0 0 64px; height: 64px; border-radius: 50%; background: var(--surface); color: var(--accent-ink); font-size: 25px; font-weight: 850; }
.avatar-art { display: block; width: 60px; height: 53px; }
.profile-copy { flex: 1; min-width: 0; }
.profile-name, .profile-subtitle { display: block; overflow-wrap: anywhere; white-space: normal; }
.profile-name { font-size: 22px; font-weight: 830; line-height: 1.25; }
.profile-subtitle { margin-top: 4px; color: var(--muted); font-size: 13px; }
.edit-profile { display: flex; min-height: 38px; flex-shrink: 0; align-items: center; gap: 4px; padding: 0 11px; border-radius: 13px; background: var(--surface); color: var(--accent-ink); font-size: 13px; font-weight: 720; }
.edit-profile .ui-icon { font-size: 16px; }
.profile-activity { display: flex; margin-top: 17px; padding-top: 8px; border-top: 1px solid var(--line); }
.activity-item { flex: 1; border-radius: 13px; padding: 3px 0; }
.activity-number { display: block; color: var(--ink); font-size: 24px; font-weight: 800; font-variant-numeric: tabular-nums; }
.activity-label { display: flex; gap: 4px; align-items: center; justify-content: center; font-size: 13px; color: var(--muted); }
.activity-label .ui-icon { font-size: 16px; color: var(--accent-ink); }
.profile-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; margin-top: 16px; }
.feature-card { display: flex; min-width: 0; min-height: 88px; grid-column: 1 / -1; gap: 12px; align-items: center; padding: 16px; border: 1px solid var(--line); border-radius: 20px; box-shadow: var(--card-shadow); background: var(--surface); color: var(--ink); text-align: left; transition: transform 140ms var(--ease-ui); }
.feature-card:active { transform: scale(.98); }
.feature-copy { flex: 1; min-width: 0; white-space: normal; }
.feature-top { display: grid; flex: 0 0 40px; height: 40px; place-items: center; border-radius: 14px; background: var(--accent-tint); color: var(--accent-ink); font-size: 23px; }
.feature-card .feature-arrow { color: var(--muted); font-size: 17px; }
.feature-title, .feature-detail { display: block; }
.feature-title { font-size: 17px; font-weight: 780; }
.feature-detail { margin-top: 3px; color: var(--muted); font-size: 13px; }
.feature-card.diet { background: linear-gradient(110deg, var(--surface) 35%, var(--food-sage)); }
.feature-art { width: 95px; height: 77px; margin: -6px 0; }
.feature-card.diet .feature-top { display: none; }
.feature-card.contribute, .feature-card.certification { grid-column: auto; min-height: 137px; flex-direction: column; align-items: flex-start; }
.feature-card.contribute .feature-arrow, .feature-card.certification .feature-arrow { position: absolute; top: 25px; right: 16px; }
.feature-card.contribute .feature-top, .feature-card.certification .feature-top { flex: none; width: 40px; }
.feature-card.contribute .feature-top { background: var(--food-gold); color: var(--rating-ink); }
.palette { display: flex; padding-left: 8px; }
.palette view { margin-left: -8px; width: 25px; height: 25px; border: 2px solid var(--surface); border-radius: 50%; background: var(--accent-main); }
.palette view:first-child { background: #f3974e; }
.palette view:nth-child(2) { background: #6da688; }
@media (max-width: 360px) {
  .profile-grid { gap: 9px; margin-top: 10px; }
  .profile-hero, .feature-card { padding: 12px; }
  .feature-title { font-size: 16px; }
  .feature-detail { font-size: 12px; }
  .feature-art { width: 72px; }
}
.profile-overlay { position: fixed; z-index: 40; inset: 0; display: flex; align-items: flex-end; justify-content: center; padding-inline: env(safe-area-inset-left, 0px) env(safe-area-inset-right, 0px); }
.sheet-backdrop { position: absolute; inset: 0; background: var(--sheet-scrim); animation: sheet-fade-in 200ms ease both; }
.profile-sheet { position: relative; width: 100%; max-width: 560px; padding: 8px 0 env(safe-area-inset-bottom); overflow: hidden; border: 1px solid var(--line); border-radius: 23px 23px 0 0; background: var(--surface); color: var(--ink); box-shadow: var(--card-shadow); animation: sheet-in 255ms var(--ease-ui) both; }
.sheet-handle { width: 33px; height: 3px; margin: 1px auto 7px; border-radius: 8px; background: var(--line); }
.sheet-header { display: flex; min-height: 43px; align-items: center; justify-content: space-between; gap: 8px; padding: 0 17px 6px; }
.sheet-title { min-width: 0; overflow-wrap: anywhere; font-size: 20px; font-weight: 800; }
.sheet-close { display: flex; flex: 0 0 36px; width: 36px; height: 36px; align-items: center; justify-content: center; border: 1px solid var(--line); border-radius: 50%; background: var(--surface-alt); color: var(--ink); font-size: 20px; }
.sheet-scroll { max-height: 69vh; overscroll-behavior: contain; }
/* #ifdef H5 */
.profile-sheet { --sheet-body-limit: min(72vh, calc(100vh - 72px - env(safe-area-inset-bottom, 0px) - env(safe-area-inset-top, 0px))); }
@supports (height: 100dvh) {
  .profile-sheet { --sheet-body-limit: min(72dvh, calc(100dvh - 72px - env(safe-area-inset-bottom, 0px) - env(safe-area-inset-top, 0px))); }
}
.sheet-scroll, .sheet-scroll :deep(.uni-scroll-view) { max-height: var(--sheet-body-limit); overscroll-behavior: contain; scrollbar-width: none; }
.sheet-scroll :deep(.uni-scroll-view::-webkit-scrollbar) { display: none; }
/* #endif */
/* #ifndef H5 */
.sheet-scroll.sheet-tall { height: 69vh; }
/* #endif */
.sheet-body { padding: 10px 17px 21px; }
.leaving .sheet-backdrop { animation: sheet-fade-out 190ms ease both; }
.leaving .profile-sheet { animation: sheet-out 195ms cubic-bezier(.32,.72,0,1) both; }
@keyframes sheet-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes sheet-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes sheet-in { from { transform: translateY(100%); } to { transform: translateY(0); } }
@keyframes sheet-out { from { transform: translateY(0); } to { transform: translateY(100%); } }
.sheet-message { display: flex; min-height: 149px; flex-direction: column; align-items: center; justify-content: center; padding: 8px; text-align: center; }
.message-icon { display: flex; width: 45px; height: 45px; align-items: center; justify-content: center; margin-bottom: 9px; border-radius: 13px; background: var(--accent-tint); color: var(--accent-ink); font-size: 25px; }
.message-title { color: var(--ink); font-weight: 750; }
.message-detail { margin-top: 5px; color: var(--muted); font-size: 13px; }
.profile-form { display: grid; gap: 10px; }
.form-row { display: flex; align-items: center; gap: 10px; color: var(--ink); font-weight: 700; }
.form-row input { flex: 1; min-width: 0; height: 40px; padding: 0 9px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface-alt); color: var(--ink); font-size: 14px; font-weight: 400; }
.save-profile { justify-self: end; min-height: 40px; padding: 0 11px; border-radius: 8px; background: var(--accent-tint); color: var(--accent-ink); font-weight: 750; }
.entry-list { display: grid; gap: 7px; }
.profile-entry { display: flex; width: 100%; min-height: 61px; align-items: center; gap: 9px; padding: 5px; border: 1px solid var(--line); border-radius: 10px; color: var(--ink); text-align: left; }
.entry-image { flex: 0 0 46px; width: 46px; height: 46px; border-radius: 7px; background: var(--image-bg); }
.entry-body { flex: 1; min-width: 0; }
.entry-title, .entry-meta, .entry-note { display: block; overflow-wrap: break-word; }
.entry-title { font-weight: 750; }
.entry-meta, .entry-note { color: var(--muted); font-size: 12px; }
.entry-arrow { margin-right: 4px; color: var(--accent-ink); font-size: 16px; }
@media (min-width: 700px) {
  .profile-hero { min-height: 125px; padding: 18px 22px; }
  .profile-grid { gap: 14px; }
  .profile { max-width: 680px; margin: 0 auto; }
  .feature-card { min-height: 114px; padding: 14px 17px; }
  .sheet-header, .sheet-body { padding-right: 22px; padding-left: 22px; }
}
@media (prefers-reduced-motion: reduce) {
  .feature-card { transition: none; }
  .feature-card:active { transform: none; }
  .profile-overlay .sheet-backdrop, .profile-overlay .profile-sheet { animation: none; }
  .profile-overlay.leaving { visibility: hidden; }
}
</style>
