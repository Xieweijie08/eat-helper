<template>
  <view class="contribution">
    <view class="contribution-tabs" aria-label="投稿方式">
      <button v-for="item in modes" :key="item.id" class="contribution-tab" :class="{ active: mode === item.id }"
        role="button" tabindex="0" :aria-pressed="mode === item.id" :disabled="sending"
        @click="changeMode(item.id)" @keydown.enter.prevent="changeMode(item.id)" @keydown.space.prevent="changeMode(item.id)">{{ item.label }}</button>
    </view>
    <text class="contribution-intro">管理员审核通过后，内容会显示在食堂菜单里。</text>

    <view v-if="mode === 'photo'" class="contribution-fields">
      <picker :range="stallOptions" :value="stallIndex" @change="selectStall">
        <view class="field-pick"><text class="field-label">食堂窗口</text><text class="field-value">{{ stallOptions[stallIndex] }}</text><UiIcon name="arrow-down" /></view>
      </picker>
      <picker v-if="stallId" :range="photoOptions" range-key="label" :value="photoIndex" @change="photoIndex = Number($event.detail.value)">
        <view class="field-pick"><text class="field-label">照片归属</text><text class="field-value">{{ photoOptions[photoIndex]?.label }}</text><UiIcon name="arrow-down" /></view>
      </picker>
      <textarea v-model="note" class="form-textarea" aria-label="照片备注" :maxlength="300" placeholder="照片备注（选填）" />
    </view>

    <view v-else class="contribution-fields">
      <view class="mode-choices" aria-label="资料类型">
        <button class="choice-chip" :class="{ selected: !newStall }" role="button" tabindex="0" :aria-pressed="!newStall" :disabled="sending"
          @click="changeTarget(false)" @keydown.enter.prevent="changeTarget(false)" @keydown.space.prevent="changeTarget(false)">补充菜品</button>
        <button class="choice-chip" :class="{ selected: newStall }" role="button" tabindex="0" :aria-pressed="newStall" :disabled="sending"
          @click="changeTarget(true)" @keydown.enter.prevent="changeTarget(true)" @keydown.space.prevent="changeTarget(true)">新增窗口</button>
      </view>
      <picker v-if="!newStall" :range="stallOptions" :value="stallIndex" @change="selectStall">
        <view class="field-pick"><text class="field-label">食堂窗口</text><text class="field-value">{{ stallOptions[stallIndex] }}</text><UiIcon name="arrow-down" /></view>
      </picker>
      <view class="mode-choices" aria-label="资料录入方式">
        <button class="choice-chip" :class="{ selected: !importing }" role="button" tabindex="0" :aria-pressed="!importing" :disabled="sending"
          @click="setImporting(false)" @keydown.enter.prevent="setImporting(false)" @keydown.space.prevent="setImporting(false)">手动填写</button>
        <button class="choice-chip" :class="{ selected: importing }" role="button" tabindex="0" :aria-pressed="importing" :disabled="sending"
          @click="setImporting(true)" @keydown.enter.prevent="setImporting(true)" @keydown.space.prevent="setImporting(true)">导入 AI 资料</button>
      </view>
      <template v-if="importing">
        <view class="prompt-box">
          <text>把提示词和菜单照片或文字发给 AI。核对菜名、价格和标签，再粘贴生成的 JSON。</text>
          <button class="form-action" role="button" tabindex="0" @click="copyPrompt" @keydown.enter.prevent="copyPrompt" @keydown.space.prevent="copyPrompt">复制 AI 提示词</button>
        </view>
        <textarea v-model="jsonText" class="form-textarea json-entry" aria-label="JSON 资料" :maxlength="-1" placeholder="在此粘贴 AI 生成的 JSON" />
        <view v-if="importPreview" class="import-preview">
          <view class="preview-heading">
            <text>已识别 {{ importPreview.dishes.length }} 道菜</text>
            <button class="form-action" role="button" tabindex="0" :aria-expanded="showPreview"
              @click="showPreview = !showPreview" @keydown.enter.prevent="showPreview = !showPreview"
              @keydown.space.prevent="showPreview = !showPreview">{{ showPreview ? '收起预览' : '查看预览' }}</button>
          </view>
          <template v-if="showPreview">
            <view v-if="importPreview.stall" class="preview-row">
              <view class="preview-copy"><text>{{ importPreview.stall.name }}</text><text class="form-help">{{ stallLocation(importPreview.stall) }}</text></view>
            </view>
            <view v-for="dish in importPreview.dishes" :key="dish.name" class="preview-row">
              <view class="preview-copy"><text>{{ dish.name }}</text><text class="form-help">{{ dishLabels(dish).join(' · ') }}</text></view>
              <text class="preview-price">¥{{ dish.price }}</text>
            </view>
          </template>
        </view>
      </template>
      <template v-else>
        <template v-if="newStall">
          <input v-model="windowForm.name" class="form-input" maxlength="40" aria-label="窗口名称" placeholder="窗口名称" />
          <input v-model="windowForm.canteen" class="form-input" maxlength="32" aria-label="食堂名称" placeholder="食堂名称" />
          <view class="input-pair">
            <input v-model="windowForm.floor" class="form-input" maxlength="16" aria-label="楼层" placeholder="楼层，如一楼" />
            <input v-model="windowForm.number" class="form-input" maxlength="20" aria-label="窗口号" placeholder="窗口号，如 08 号" />
          </view>
          <input v-model="windowForm.tags" class="form-input" maxlength="120" aria-label="窗口标签" placeholder="窗口标签（选填，用逗号分隔）" />
          <button v-if="!includeDish" class="form-action" role="button" tabindex="0" :disabled="sending"
            @click="includeDish = true" @keydown.enter.prevent="includeDish = true" @keydown.space.prevent="includeDish = true">同时添加一道菜</button>
        </template>
        <view v-if="!newStall || includeDish" class="contribution-fields">
          <button v-if="newStall" class="form-action" role="button" tabindex="0" :disabled="sending"
            @click="includeDish = false" @keydown.enter.prevent="includeDish = false" @keydown.space.prevent="includeDish = false">仅提交窗口资料</button>
          <input v-model="dishForm.name" class="form-input" maxlength="40" aria-label="菜名" placeholder="菜名" />
          <view class="input-pair">
            <input v-model="dishForm.price" class="form-input" type="digit" maxlength="7" aria-label="价格（元）" placeholder="价格（元）" />
            <picker :range="contributionCategories" :value="dishForm.category" @change="dishForm.category = Number($event.detail.value)">
              <view class="field-pick field-pick-single"><text class="field-value">{{ contributionCategories[dishForm.category] ?? '菜品分类' }}</text><UiIcon name="arrow-down" /></view>
            </picker>
          </view>
          <input v-model="dishForm.tags" class="form-input" maxlength="120" aria-label="菜品标签" placeholder="菜品标签（选填，用逗号分隔）" />
        </view>
      </template>
    </view>

    <view class="image-field" :class="{ 'has-preview': activePhoto }">
      <image v-if="activePhoto" class="submission-preview" :src="activePhoto" mode="aspectFill" />
      <view class="image-info">
        <text class="image-label">{{ imageLabel }}</text>
        <text class="form-help">JPG、PNG、WebP，最大 5 MB</text>
      </view>
      <view class="image-controls">
        <button class="form-action image-action" role="button" tabindex="0" :disabled="sending"
          @click="choosePhoto" @keydown.enter.prevent="choosePhoto" @keydown.space.prevent="choosePhoto">{{ activePhoto ? '换图' : '选图' }}</button>
        <button v-if="activePhoto" class="form-action" role="button" tabindex="0" :disabled="sending"
          @click="removePhoto" @keydown.enter.prevent="removePhoto" @keydown.space.prevent="removePhoto">移除</button>
      </view>
    </view>
    <text v-if="errorMessage" class="contribution-feedback" role="alert">{{ errorMessage }}</text>
    <button class="submit-contribution press-feedback" role="button" tabindex="0" :disabled="sending"
      @click="submit" @keydown.enter.prevent="submit" @keydown.space.prevent="submit">{{ sending ? '正在上传…' : '提交审核' }}</button>

    <view v-if="receipts.length" class="receipts">
      <view class="receipts-header">
        <text>我的投稿</text>
        <button class="form-action" role="button" tabindex="0" :disabled="checking"
          @click="checkReceipts" @keydown.enter.prevent="checkReceipts" @keydown.space.prevent="checkReceipts">{{ checking ? '刷新中…' : '刷新状态' }}</button>
      </view>
      <text v-if="receiptMessage" class="form-help" role="status">{{ receiptMessage }}</text>
      <view v-for="receipt in receipts" :key="receipt.id" class="receipt">
        <view><text class="receipt-title">{{ receipt.title }}</text><text v-if="receipt.reason" class="form-help">{{ receipt.reason }}</text></view>
        <text class="receipt-status">{{ statusLabels[receipt.status] }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { dishes, refreshCatalog, requestApi, stalls, uploadApi } from '../data/catalog.js'
import { dishLabels, stallLocation } from '../data/canteen.js'
import { contributionCategories, contributionPrompt, normalizeContribution, parseContribution } from '../data/contribution.js'
import { addSubmissionReceipt, readSubmissionReceipts, saveSubmissionReceipts } from '../data/submissionReceipts.js'
import UiIcon from './UiIcon.vue'

const modes = [{ id: 'photo', label: '上传照片' }, { id: 'data', label: '提交资料' }]
const statusLabels = { pending: '待审核', approved: '已发布', rejected: '已退回' }
const mode = ref('photo')
const newStall = ref(false)
const importing = ref(false)
const includeDish = ref(false)
const stallId = ref('')
const photoIndex = ref(0)
const note = ref('')
const jsonText = ref('')
const showPreview = ref(false)
const photos = reactive({ photo: '', data: '' })
const windowForm = reactive(emptyWindow())
const dishForm = reactive(emptyDish())
const sending = ref(false)
const checking = ref(false)
const errorMessage = ref('')
const receiptMessage = ref('')
const receipts = ref(readSubmissionReceipts())

const selectedStall = computed(() => stalls.value.find(stall => stall.id === stallId.value))
const stallIndex = computed(() => stalls.value.findIndex(stall => stall.id === stallId.value) + 1)
const stallOptions = computed(() => ['选择已发布的窗口', ...stalls.value.map(stall => stall.name + ' · ' + stallLocation(stall))])
const photoOptions = computed(() => [
  { id: stallId.value, type: 'stall', label: '窗口店面图' },
  ...dishes.value.filter(dish => dish.stallId === stallId.value)
    .map(dish => ({ id: dish.id, type: 'dish', label: dish.name + (dish.image ? '' : '（待补照片）') }))
])
const activePhoto = computed(() => photos[mode.value])
const imageLabel = computed(() => mode.value === 'photo' ? '投稿照片' : newStall.value
  ? '窗口照片（选填）' : '菜品照片（单菜选填）')
const importPreview = computed(() => {
  if (!importing.value || !jsonText.value.trim()) return null
  try { return normalizeContribution(parseContribution(jsonText.value), newStall.value ? '' : 'existing') }
  catch { return null }
})
onMounted(() => {
  void refreshCatalog()
  if (receipts.value.length) void checkReceipts(false)
})
watch([mode, newStall, importing, stallId], () => { errorMessage.value = '' })

function emptyWindow() {
  return { name: '', canteen: '', floor: '', number: '', tags: '' }
}

function emptyDish() {
  return { name: '', price: '', category: -1, tags: '' }
}

function changeMode(value) {
  if (!sending.value) mode.value = value
}

function changeTarget(value) {
  if (sending.value || newStall.value === value) return
  newStall.value = value
  photos.data = ''
}

function setImporting(value) {
  if (!sending.value) importing.value = value
}

function selectStall(event) {
  if (sending.value) return
  stallId.value = stalls.value[Number(event.detail.value) - 1]?.id || ''
  photoIndex.value = 0
}

function choosePhoto() {
  if (sending.value) return
  const currentMode = mode.value
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success(result) {
      if (result.tempFiles?.[0]?.size > 5 * 1024 * 1024) {
        errorMessage.value = '照片超过 5 MB，请压缩后重试'
        return
      }
      photos[currentMode] = result.tempFilePaths[0]
      errorMessage.value = ''
    },
    fail(error) {
      if (!error.errMsg?.includes('cancel')) errorMessage.value = '无法选择照片，请检查相册权限'
    }
  })
}

function removePhoto() {
  if (!sending.value) photos[mode.value] = ''
}

function copyPrompt() {
  const text = contributionPrompt(newStall.value)
  uni.setClipboardData({
    data: text,
    success: () => uni.showToast({ title: '提示词已复制', icon: 'success' }),
    fail: () => uni.showModal({ title: '复制此提示词', content: text, showCancel: false })
  })
}

function splitTags(text) {
  return text.split(/[,，、\n]+/).map(tag => tag.trim()).filter(Boolean)
}

function dataFromForm() {
  if (importing.value) return parseContribution(jsonText.value)
  const stall = newStall.value ? { ...windowForm, tags: splitTags(windowForm.tags) } : null
  const menu = !newStall.value || includeDish.value ? [{
    name: dishForm.name,
    price: dishForm.price.toString().trim() ? Number(dishForm.price) : NaN,
    category: contributionCategories[dishForm.category],
    tags: splitTags(dishForm.tags)
  }] : []
  return { stall, dishes: menu }
}

async function submit() {
  if (sending.value) return
  sending.value = true
  errorMessage.value = ''
  try {
    let result
    let title
    if (mode.value === 'photo') {
      const target = photoOptions.value[photoIndex.value]
      if (!selectedStall.value || !target) throw new Error('请先选择要补照片的窗口或菜品')
      if (!activePhoto.value) throw new Error('请选择一张照片')
      title = target.type === 'stall' ? selectedStall.value.name + ' · 店面图' : target.label.replace('（待补照片）', '') + ' · 菜品图'
      result = await uploadApi('/api/submissions/photo', activePhoto.value, {
        targetId: target.id, targetType: target.type, note: note.value
      })
      note.value = ''
    } else {
      const targetId = newStall.value ? '' : selectedStall.value?.id
      if (targetId == null) throw new Error('请先选择要补充菜品的窗口')
      const data = normalizeContribution(dataFromForm(), targetId)
      if (activePhoto.value && targetId && data.dishes.length !== 1) throw new Error('批量导入时，请先移除照片')
      title = data.stall?.name || (data.dishes.length === 1 ? data.dishes[0].name : selectedStall.value.name + ' · ' + data.dishes.length + ' 道菜')
      result = activePhoto.value
        ? await uploadApi('/api/submissions/data', activePhoto.value, { targetId, data: JSON.stringify(data) })
        : await requestApi('/api/submissions/data', 'POST', { targetId, data })
      jsonText.value = ''
      showPreview.value = false
      Object.assign(windowForm, emptyWindow())
      Object.assign(dishForm, emptyDish())
      includeDish.value = false
    }
    photos[mode.value] = ''
    receipts.value = addSubmissionReceipt(result, title)
    receiptMessage.value = '投稿已收到，可以在这里查看审核结果。'
    uni.showToast({ title: '已提交审核', icon: 'success' })
  } catch (error) {
    errorMessage.value = error.message
  } finally {
    sending.value = false
  }
}

async function checkReceipts(showMessage = true) {
  if (checking.value) return
  checking.value = true
  receiptMessage.value = ''
  const entries = await Promise.allSettled(receipts.value.map(async receipt => {
    const status = await requestApi('/api/submissions/' + receipt.id)
    return { ...receipt, status: status.status, reason: status.reason }
  }))
  const updates = new Map(entries.filter(entry => entry.status === 'fulfilled').map(entry => [entry.value.id, entry.value]))
  const newlyPublished = receipts.value.some(receipt => receipt.status !== 'approved' && updates.get(receipt.id)?.status === 'approved')
  receipts.value = receipts.value.map(receipt => updates.get(receipt.id) || receipt)
  saveSubmissionReceipts(receipts.value)
  checking.value = false
  if (newlyPublished) void refreshCatalog()
  if (showMessage) receiptMessage.value = entries.some(entry => entry.status === 'rejected')
    ? '有投稿状态未能刷新，请稍后再试。' : '已刷新审核状态。'
}
</script>

<style scoped>
.contribution, .contribution-fields { display: grid; min-width: 0; gap: 9px; }
.contribution { gap: 12px; }
.contribution-tabs, .mode-choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
.contribution-tabs { padding: 4px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface-alt); }
.contribution .contribution-tab, .contribution .choice-chip, .contribution .form-action, .contribution .submit-contribution {
  display: flex; min-width: 0; align-items: center; justify-content: center; text-align: center; line-height: 1.35;
}
.contribution-tabs .contribution-tab { min-height: 41px; padding: 6px; border-radius: 8px; color: var(--muted); font-weight: 680; }
.contribution-tabs .contribution-tab.active { color: var(--ink); background: var(--surface); box-shadow: 0 0 0 1px var(--line); }
.mode-choices .choice-chip { padding: 7px 6px; min-height: 39px; border: 1px solid var(--line); border-radius: 8px; color: var(--muted); font-size: 13px; }
.mode-choices .choice-chip.selected { border-color: var(--accent-ink); color: var(--accent-ink); background: var(--accent-tint); font-weight: 700; }
.contribution-intro, .form-help { color: var(--muted); font-size: 12px; line-height: 1.5; }
.form-help { display: block; }
.form-input, .form-textarea, .field-pick { width: 100%; min-width: 0; border: 1px solid var(--line); border-radius: 8px; background: var(--surface-alt); color: var(--ink); font-size: 14px; }
.form-input, .field-pick { height: 43px; padding: 0 9px; line-height: 1.35; }
.form-input { text-align: center; }
/* #ifdef H5 */
.form-input :deep(.uni-input-input), .form-input :deep(.uni-input-placeholder) { text-align: center; }
/* #endif */
.field-pick { display: grid; grid-template-columns: auto minmax(0, 1fr) 14px; align-items: center; column-gap: 6px; cursor: pointer; }
.field-pick-single { grid-template-columns: minmax(0, 1fr) 14px; padding-left: 29px; }
.field-label { white-space: nowrap; }
.field-value { display: block; min-width: 0; overflow: hidden; color: var(--muted); text-align: center; text-overflow: ellipsis; white-space: nowrap; }
.field-pick .ui-icon { color: var(--accent-ink); }
.form-textarea { height: 74px; padding: 9px 11px; }
.form-textarea.json-entry { height: 137px; }
.input-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.prompt-box { display: grid; justify-items: start; gap: 3px; padding: 11px; border: 1px solid var(--line); border-radius: 8px; color: var(--muted); font-size: 13px; }
.import-preview { padding: 0 9px; border: 1px solid var(--line); border-radius: 8px; font-size: 13px; }
.preview-heading, .preview-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.preview-row { padding: 6px 0; border-top: 1px solid var(--line); overflow-wrap: anywhere; }
.preview-copy { min-width: 0; }
.preview-price { flex-shrink: 0; color: var(--price-ink); font-weight: 700; }
.contribution .form-action { justify-self: start; min-height: 34px; padding: 4px 5px; color: var(--accent-ink); font-size: 13px; font-weight: 700; }
.image-field { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 7px; padding: 10px; border: 1px dashed var(--line); border-radius: 10px; }
.image-field.has-preview { grid-template-columns: 43px minmax(0, 1fr) auto; }
.image-info { min-width: 0; text-align: center; }
.image-controls { display: flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; }
.image-label, .receipt-title { display: block; color: var(--ink); font-weight: 650; }
.submission-preview { width: 43px; height: 43px; border-radius: 6px; }
.contribution .image-action { padding-right: 10px; padding-left: 10px; border-radius: 8px; background: var(--accent-tint); }
.contribution .submit-contribution { width: 100%; min-height: 44px; border-radius: 9px; background: var(--accent-tint); color: var(--accent-ink); font-weight: 750; }
.contribution-feedback { color: var(--price-ink); font-size: 13px; }
.receipts { margin-top: 3px; padding-top: 9px; border-top: 1px solid var(--line); }
.receipts-header, .receipt { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.receipts-header { font-weight: 750; }
.receipt { padding: 8px 0; border-top: 1px solid var(--line); font-size: 13px; }
.receipt > view { min-width: 0; overflow-wrap: anywhere; }
.receipt-status { flex-shrink: 0; padding: 2px 7px; border-radius: 5px; background: var(--accent-tint); color: var(--accent-ink); font-size: 12px; text-align: center; }
@media (max-width: 340px) {
  .image-field.has-preview { grid-template-columns: 43px minmax(0, 1fr); }
  .image-field.has-preview .image-controls { grid-column: 1 / -1; }
}
</style>
