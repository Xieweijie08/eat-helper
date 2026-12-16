<template>
  <view class="detail-overlay" :class="[variant, { leaving }]" @keydown="keyAction">
    <view class="detail-scrim" @click="dismiss" @touchmove.stop.prevent />
    <view class="detail-dialog" role="dialog" aria-modal="true" :aria-label="title">
      <view class="detail-dialog-head">
        <text class="detail-dialog-title">{{ title }}</text>
        <button ref="closeButton" class="detail-close press-feedback" role="button" tabindex="0" aria-label="关闭"
          @click="dismiss" @keydown.enter.prevent="dismiss" @keydown.space.prevent="dismiss"><UiIcon name="close" /></button>
      </view>
      <slot />
    </view>
  </view>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import UiIcon from './UiIcon.vue'

const props = defineProps({ title: { type: String, required: true }, variant: { type: String, default: 'sheet' }, busy: Boolean })
const emit = defineEmits(['close'])
const leaving = ref(false)
const closeButton = ref(null)
let returnFocus
let timer

function dismiss() {
  if (props.busy || leaving.value) return
  // #ifdef H5
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return }
  // #endif
  leaving.value = true
  timer = setTimeout(finish, 185)
}

function finish() {
  emit('close')
  // #ifdef H5
  nextTick(() => returnFocus?.focus({ preventScroll: true }))
  // #endif
}

function keyAction(event) {
  // #ifdef H5
  if (event.key === 'Escape') { event.preventDefault(); dismiss(); return }
  if (event.key !== 'Tab') return
  const items = [...event.currentTarget.querySelectorAll('[tabindex="0"], input, textarea')]
    .filter(item => !item.closest('[disabled]') && item.getClientRects().length)
  if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items.at(-1)?.focus() }
  else if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0]?.focus() }
  // #endif
}

onMounted(() => {
  // #ifdef H5
  returnFocus = document.activeElement
  nextTick(() => (closeButton.value?.$el || closeButton.value)?.focus({ preventScroll: true }))
  // #endif
})

onBeforeUnmount(() => clearTimeout(timer))
defineExpose({ dismiss })
</script>

<style scoped>
.detail-overlay { position: fixed; inset: 0; z-index: 80; display: flex; align-items: flex-end; justify-content: center; padding-inline: env(safe-area-inset-left, 0px) env(safe-area-inset-right, 0px); }
.detail-scrim { position: absolute; inset: 0; background: var(--sheet-scrim, rgba(15,12,11,.57)); animation: scrim-in 215ms ease both; }
.detail-dialog { position: relative; width: 100%; max-width: 480px; max-height: 88vh; overflow: auto; overscroll-behavior: contain; padding: 12px 16px calc(16px + env(safe-area-inset-bottom)); border: 1px solid var(--line); border-radius: 21px 21px 0 0; background: var(--surface); color: var(--ink); animation: dialog-sheet-in 255ms var(--ease-ui) both; }
.detail-dialog-head { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 9px; }
.detail-dialog-title { min-width: 0; font-size: 18px; font-weight: 780; overflow-wrap: anywhere; }
.detail-close { display: grid; place-items: center; width: 37px; height: 37px; flex-shrink: 0; border: 1px solid var(--line); border-radius: 50%; background: var(--surface-alt); color: var(--ink); font-size: 20px; }
.viewer { align-items: center; padding: 8px; padding-left: max(8px, env(safe-area-inset-left, 0px)); padding-right: max(8px, env(safe-area-inset-right, 0px)); }
.viewer .detail-scrim { background: rgba(15,13,12,.79); }
.viewer .detail-dialog { display: flex; max-width: 840px; flex-direction: column; overflow: hidden; padding: 9px 10px 11px; border-color: #3d3937; border-radius: 17px; background: #1f1c1a; color: #faf4ed; animation: dialog-photo-in 255ms var(--ease-ui) both; }
.viewer .detail-close { border-color: #4d4540; background: #312b28; color: #faf4ed; }
.leaving { pointer-events: none; }
.leaving .detail-scrim { animation: scrim-in 180ms ease reverse both; }
.leaving .detail-dialog { animation: dialog-sheet-out 180ms ease both; }
.viewer.leaving .detail-dialog { animation: dialog-photo-out 180ms ease both; }
@keyframes scrim-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes dialog-sheet-in { from { transform: translateY(100%); } to { transform: translateY(0); } }
@keyframes dialog-sheet-out { from { transform: translateY(0); } to { transform: translateY(100%); } }
@keyframes dialog-photo-in { from { opacity: 0; transform: translateY(10px) scale(.94); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes dialog-photo-out { from { opacity: 1; transform: scale(1); } to { opacity: 0; transform: translateY(7px) scale(.96); } }
/* #ifdef H5 */
@supports (height: 100dvh) {
  .detail-dialog { max-height: min(88dvh, calc(100dvh - env(safe-area-inset-top, 0px) - 8px)); }
  .viewer { padding-top: max(8px, env(safe-area-inset-top, 0px)); padding-bottom: max(8px, env(safe-area-inset-bottom, 0px)); }
  .viewer .detail-dialog { max-height: min(88dvh, calc(100dvh - max(8px, env(safe-area-inset-top, 0px)) - max(8px, env(safe-area-inset-bottom, 0px)))); }
}
/* #endif */
@media (prefers-reduced-motion: reduce) { .detail-overlay .detail-dialog, .detail-overlay .detail-scrim { animation: none; } }
</style>
