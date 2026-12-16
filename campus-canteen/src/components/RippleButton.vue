<template>
  <button ref="control" class="ripple-button" hover-class="none" role="button" :tabindex="disabled ? -1 : 0"
    :disabled="disabled" :aria-label="ariaLabel"
    @touchstart="startTouch" @touchmove="moveTouch" @touchcancel="cancelTouch"
    @click="activate" @keydown.enter.prevent="activateKey" @keydown.space.prevent="activateKey">
    <slot />
    <view v-if="wave" :key="wave.id" class="touch-wave" :style="wave.style" aria-hidden="true" />
  </button>
</template>

<script setup>
import { getCurrentInstance, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'

defineOptions({ options: { virtualHost: true, styleIsolation: 'apply-shared' } })
const props = defineProps({ disabled: Boolean, ariaLabel: String })
const emit = defineEmits(['click'])
const control = ref(null)
const wave = ref(null)
const instance = getCurrentInstance()
let sequence = 0
let timer
let touch
let moved = false
let lastTouch = 0
let lastWave = 0
let desktopControl
const growTime = 240
const fadeDelay = 210
const fadeTime = 250
const resetSignal = inject('card-ripple-reset', null)

function clearWave() {
  sequence++
  clearTimeout(timer)
  wave.value = null
  lastWave = 0
}

if (resetSignal) watch(resetSignal, () => {
  clearWave()
  touch = null
  moved = false
  lastTouch = 0
}, { flush: 'sync' })

function reduceMotion() {
  // #ifdef H5
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // #endif
  // #ifndef H5
  return false
  // #endif
}

function point(event) {
  const finger = event.touches?.[0] || event.changedTouches?.[0]
  return { x: finger?.clientX ?? event.clientX ?? event.detail?.x, y: finger?.clientY ?? event.clientY ?? event.detail?.y }
}

function draw(at) {
  if (reduceMotion()) return
  const id = ++sequence
  lastWave = Date.now()
  const show = rect => {
    if (id !== sequence || !rect?.width || !rect.height) return
    lastWave = Date.now()
    const x = Number.isFinite(at?.x) ? Math.min(rect.width, Math.max(0, at.x - rect.left)) : rect.width / 2
    const y = Number.isFinite(at?.y) ? Math.min(rect.height, Math.max(0, at.y - rect.top)) : rect.height / 2
    const radius = Math.ceil(Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y))) + 3
    wave.value = { id, style: {
      left: x - radius + 'px', top: y - radius + 'px', width: radius * 2 + 'px', height: radius * 2 + 'px',
      '--wave-grow': growTime + 'ms', '--wave-fade-delay': fadeDelay + 'ms', '--wave-fade': fadeTime + 'ms'
    } }
    clearTimeout(timer)
    timer = setTimeout(() => { wave.value = null }, fadeDelay + fadeTime + 50)
  }
  // #ifdef H5
  const button = control.value?.$el || control.value
  if (button?.getBoundingClientRect) {
    const rect = button.getBoundingClientRect()
    const topOffset = at?.raw ? 0 : uni.getWindowInfo().windowTop || 0
    show({ left: rect.left, top: rect.top - topOffset, width: rect.width, height: rect.height })
    return
  }
  // #endif
  uni.createSelectorQuery().in(instance.proxy).select('.ripple-button').boundingClientRect(show).exec()
}

function startTouch(event) {
  if (props.disabled) return
  touch = point(event)
  moved = false
  lastTouch = Date.now()
  draw(touch)
}

function moveTouch(event) {
  if (!touch || moved) return
  const at = point(event)
  if (event.touches?.length > 1 || Math.hypot(at.x - touch.x, at.y - touch.y) > 10) cancelTouch()
}

function cancelTouch() {
  moved = true
  clearWave()
}

function startMouse(event) {
  if (!props.disabled && event.pointerType === 'mouse' && event.button === 0 && Date.now() - lastTouch > 650) {
    draw({ x: event.clientX, y: event.clientY, raw: true })
  }
}

function activate(event) {
  if (props.disabled || (moved && Date.now() - lastTouch < 800)) return
  if (!wave.value && Date.now() - lastWave > 180) draw(event.detail === 0 ? null : point(event))
  emit('click', event)
}

function activateKey(event) {
  if (props.disabled) return
  draw(null)
  emit('click', event)
}

onMounted(() => {
  // #ifdef H5
  desktopControl = control.value?.$el || control.value
  desktopControl?.addEventListener?.('pointerdown', startMouse)
  // #endif
})

onBeforeUnmount(() => {
  desktopControl?.removeEventListener?.('pointerdown', startMouse)
  clearWave()
})
</script>

<style scoped>
.ripple-button { position: relative; isolation: isolate; overflow: hidden; }
.touch-wave { position: absolute; z-index: 2; pointer-events: none; border-radius: 50%; background: var(--ripple-color, #15100d); opacity: .25; transform: scale(.045); animation: touch-wave-grow var(--wave-grow) cubic-bezier(.24,.65,.32,1) both, touch-wave-fade var(--wave-fade) var(--wave-fade-delay) cubic-bezier(.45,0,.6,1) forwards; }
@keyframes touch-wave-grow { from { transform: scale(.045); } to { transform: scale(1); } }
@keyframes touch-wave-fade { from { opacity: .25; } to { opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .touch-wave { display: none; }
  .ripple-button:active { filter: brightness(.91); }
}
</style>
