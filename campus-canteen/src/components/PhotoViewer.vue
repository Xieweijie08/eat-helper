<template>
  <DetailOverlay :title="current.label" variant="viewer" @close="$emit('close')">
    <movable-area :key="current.id + ':' + resetKey" class="photo-stage" scale-area>
      <movable-view class="photo-movable" direction="all" :scale="true" :scale-min="1" :scale-max="4"
        :scale-value="zoom" :inertia="false" :animation="false" @scale="onScale">
        <image class="large-photo" :src="current.src" mode="aspectFit" :aria-label="current.label" :draggable="false" />
      </movable-view>
    </movable-area>
    <view class="viewer-tools" :class="{ multiple: photos.length > 1 }">
      <view v-if="photos.length > 1" class="viewer-pages">
        <button class="photo-control" role="button" tabindex="0" aria-label="上一张" :disabled="index === 0"
          @click="step(-1)" @keydown.enter.prevent="step(-1)" @keydown.space.prevent="step(-1)">‹</button>
        <text class="photo-number">{{ index + 1 }} / {{ photos.length }}</text>
        <button class="photo-control" role="button" tabindex="0" aria-label="下一张" :disabled="index === photos.length - 1"
          @click="step(1)" @keydown.enter.prevent="step(1)" @keydown.space.prevent="step(1)">›</button>
      </view>
      <view class="viewer-zoom">
        <button class="photo-control" role="button" tabindex="0" aria-label="缩小照片" :disabled="actualZoom <= 1.001"
          @click="adjust(-.5)" @keydown.enter.prevent="adjust(-.5)" @keydown.space.prevent="adjust(-.5)">−</button>
        <button class="photo-control photo-reset" role="button" tabindex="0" aria-label="还原照片"
          @click="reset" @keydown.enter.prevent="reset" @keydown.space.prevent="reset">{{ Math.round(actualZoom * 100) }}%</button>
        <button class="photo-control" role="button" tabindex="0" aria-label="放大照片" :disabled="actualZoom >= 3.999"
          @click="adjust(.5)" @keydown.enter.prevent="adjust(.5)" @keydown.space.prevent="adjust(.5)">＋</button>
      </view>
    </view>
  </DetailOverlay>
</template>

<script setup>
import { computed, ref } from 'vue'
import DetailOverlay from './DetailOverlay.vue'

const props = defineProps({ photos: { type: Array, required: true }, initialId: { type: String, required: true } })
defineEmits(['close'])
const index = ref(Math.max(0, props.photos.findIndex(photo => photo.id === props.initialId)))
const current = computed(() => props.photos[index.value])
const zoom = ref(1)
const actualZoom = ref(1)
const resetKey = ref(0)

function onScale(event) {
  const value = Number(event.detail.scale)
  if (Number.isFinite(value)) actualZoom.value = value
}

function step(delta) {
  const next = index.value + delta
  if (next < 0 || next >= props.photos.length) return
  index.value = next
  reset()
}

function reset() {
  zoom.value = actualZoom.value = 1
  resetKey.value++
}

function adjust(delta) {
  const value = Math.min(4, Math.max(1, actualZoom.value + delta))
  if (value === 1) reset()
  else {
    if (zoom.value === value) resetKey.value++
    zoom.value = actualZoom.value = value
  }
}
</script>

<style scoped>
.photo-stage { flex: 0 1 auto; width: 100%; height: 65vh; min-height: 0; max-height: 635px; overflow: hidden; border-radius: 9px; background: #100f0e; touch-action: none; }
.photo-movable, .large-photo { width: 100%; height: 100%; }
.large-photo { display: block; user-select: none; }
.viewer-tools, .viewer-pages, .viewer-zoom { display: flex; align-items: center; gap: 6px; }
.viewer-tools { flex: 0 0 auto; flex-wrap: wrap; justify-content: flex-end; padding-top: 8px; }
.viewer-tools.multiple { justify-content: space-between; }
.viewer-tools .photo-control { display: inline-flex; align-items: center; justify-content: center; min-width: 35px; height: 35px; border: 1px solid #4d4540; border-radius: 8px; background: #302a27; color: #faf4ed; font-size: 19px; }
.viewer-tools .photo-reset { min-width: 46px; font-size: 12px; }
.photo-number { min-width: 32px; text-align: center; color: #d5c7bd; font-size: 12px; }
</style>
