<template>
  <DetailOverlay :title="'补充照片 · ' + target.name" :busy="sending" @close="$emit('close')">
    <view v-if="sent" class="quick-photo success" role="status">
      <text class="sent-title">已提交审核</text>
      <text>审核通过后会显示在窗口菜单。可在「我的 → 补充食堂信息」查看进度。</text>
    </view>
    <view v-else class="quick-photo">
      <text class="quick-help">上传当前{{ target.type === 'dish' ? '菜品' : '窗口' }}的实拍图。支持 JPG、PNG、WebP，最大 5 MB。</text>
      <RippleButton class="quick-image" :disabled="sending" @click="choose">
        <image v-if="file" class="quick-preview" :src="file" mode="aspectFit" />
        <view v-else class="pick-photo"><UiIcon name="plus" /><text>拍照或选择照片</text></view>
      </RippleButton>
      <button v-if="file" class="quick-remove" :disabled="sending" role="button" tabindex="0"
        @click="file = ''" @keydown.enter.prevent="file = ''" @keydown.space.prevent="file = ''">移除照片</button>
      <textarea v-model="note" aria-label="照片备注" class="quick-note" placeholder="照片备注（选填）" :maxlength="300" :disabled="sending" />
      <text v-if="error" class="quick-error" role="alert">{{ error }}</text>
      <button class="quick-submit" role="button" tabindex="0" :disabled="!file || sending"
        @click="submit" @keydown.enter.prevent="submit" @keydown.space.prevent="submit">{{ sending ? '正在上传···' : '提交审核' }}</button>
    </view>
  </DetailOverlay>
</template>

<script setup>
import { ref } from 'vue'
import { uploadApi } from '../data/catalog.js'
import { addSubmissionReceipt } from '../data/submissionReceipts.js'
import DetailOverlay from './DetailOverlay.vue'
import RippleButton from './RippleButton.vue'
import UiIcon from './UiIcon.vue'

const props = defineProps({ target: { type: Object, required: true } })
defineEmits(['close'])
const file = ref('')
const note = ref('')
const error = ref('')
const sending = ref(false)
const sent = ref(false)

function choose() {
  if (sending.value) return
  uni.chooseImage({
    count: 1, sizeType: ['compressed'], sourceType: ['camera', 'album'],
    success(result) {
      if (result.tempFiles?.[0]?.size > 5 * 1024 * 1024) { error.value = '照片超过 5 MB'; return }
      file.value = result.tempFilePaths[0]
      error.value = ''
    },
    fail(result) {
      if (!result.errMsg?.includes('cancel')) error.value = '无法读取照片，请检查相册或相机权限'
    }
  })
}

async function submit() {
  if (!file.value || sending.value) return
  sending.value = true
  error.value = ''
  try {
    const target = props.target
    const result = await uploadApi('/api/submissions/photo', file.value, { targetId: target.id, targetType: target.type, note: note.value.trim() })
    addSubmissionReceipt(result, target.name + (target.type === 'dish' ? ' · 菜品图' : ' · 店面图'))
    sent.value = true
  } catch (failure) {
    error.value = failure.message
  } finally {
    sending.value = false
  }
}
</script>

<style scoped>
.quick-photo { display: grid; gap: 9px; }
.quick-help, .quick-photo.success { color: var(--muted); font-size: 13px; }
.quick-photo.success { padding: 13px 0; }
.sent-title { display: block; color: var(--ink); font-size: 17px; font-weight: 750; }
.quick-photo .quick-image { width: 100%; border: 1px dashed var(--line); border-radius: 11px; background: var(--surface-alt); }
.quick-preview { display: block; width: 100%; height: 155px; }
.pick-photo { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 97px; padding: 8px; color: var(--accent-ink); font-size: 14px; font-weight: 650; text-align: center; }
.quick-note { width: 100%; height: 64px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface-alt); color: var(--ink); font-size: 13px; }
.quick-photo .quick-remove { justify-self: end; color: var(--accent-ink); font-size: 12px; padding: 3px 7px; }
.quick-photo .quick-submit { display: flex; min-height: 42px; align-items: center; justify-content: center; padding: 7px 9px; border-radius: 8px; background: var(--accent-tint); color: var(--accent-ink); font-weight: 750; text-align: center; }
.quick-error { color: var(--price-ink); font-size: 12px; }
</style>
