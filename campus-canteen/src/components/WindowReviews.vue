<template>
  <view class="window-reviews">
    <view class="detail-heading">
      <text class="detail-title">{{ stall.kind === 'category' ? '合集评价' : '窗口评价' }}</text>
      <button class="review-trigger" role="button" tabindex="0" @click="toggleEditor"
        @keydown.enter.prevent="toggleEditor" @keydown.space.prevent="toggleEditor">{{ editing ? '收起' : currentReview ? '修改我的评价' : '写评价' }}</button>
    </view>

    <view v-if="editing" class="review-editor">
      <text class="editor-label">{{ stall.kind === 'category' ? '给这个合集打分' : '给这个窗口打分' }}</text>
      <view class="star-picker">
        <button v-for="star in 5" :key="star" class="star-button" :class="{ filled: star <= draftRating }"
          role="button" tabindex="0" :aria-label="star + ' 星'" :aria-pressed="star === draftRating"
          @click="draftRating = star" @keydown.enter.prevent="draftRating = star" @keydown.space.prevent="draftRating = star">{{ star <= draftRating ? '★' : '☆' }}</button>
        <text v-if="draftRating" class="picked-rating">{{ draftRating }} / 5</text>
      </view>
      <textarea v-model="draftText" class="review-input" :maxlength="160" aria-label="评价内容" placeholder="说说口味、价格或排队情况（选填）" />
      <view class="editor-footer">
        <text class="muted">{{ currentReview?.id === 'local' ? '已有本机草稿' : '' }}</text>
        <button class="save-review" role="button" tabindex="0" :disabled="!draftRating || busy"
          @click="submitReview" @keydown.enter.prevent="submitReview" @keydown.space.prevent="submitReview">提交审核</button>
      </view>
    </view>

    <view v-if="reviews.length" class="review-list">
      <view v-for="review in reviews" :key="review.id" class="review-item"
        @longpress="holdOptions(review)" @contextmenu.prevent="showOptions(review)"
        @touchend="endPress" @touchcancel="held = false">
        <view class="review-top">
          <view class="review-avatar" :class="{ own: isOwn(review) }">{{ review.name.slice(0, 1) }}</view>
          <view class="review-author">
            <text class="review-name">{{ isOwn(review) ? '我的评价' : review.name }}</text>
            <text v-if="isOwn(review) && ['pending', 'rejected'].includes(review.status)" class="review-status" :class="review.status">
              {{ review.status === 'pending' ? '待审核 · 仅自己可见' : '已退回 · 修改后可重新提交' }}
            </text>
            <text class="review-stars" :aria-label="review.rating + ' 星'">{{ '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating) }}</text>
          </view>
          <text class="review-date">{{ review.date }}</text>
          <button class="review-more" role="button" tabindex="0" :aria-label="review.name + '的评价选项'" @click="showOptions(review)"
            @keydown.enter.prevent="showOptions(review)" @keydown.space.prevent="showOptions(review)">···</button>
        </view>
        <text v-if="review.text" class="review-text">{{ review.text }}</text>
        <view v-if="review.id !== 'local'" class="review-actions">
          <button class="review-action review-vote" :class="{ active: review.vote === 1 }" role="button" tabindex="0"
            :aria-label="'点赞 ' + (review.likes || 0)" :aria-pressed="review.vote === 1"
            @click="vote(review, 1)" @keydown.enter.prevent="vote(review, 1)" @keydown.space.prevent="vote(review, 1)">
            <UiIcon :name="review.vote === 1 ? 'hand-up-filled' : 'hand-up'" /><text>{{ review.likes || 0 }}</text>
          </button>
          <button class="review-action review-vote" :class="{ active: review.vote === -1 }" role="button" tabindex="0"
            :aria-label="'点踩 ' + (review.dislikes || 0)" :aria-pressed="review.vote === -1"
            @click="vote(review, -1)" @keydown.enter.prevent="vote(review, -1)" @keydown.space.prevent="vote(review, -1)">
            <UiIcon :name="review.vote === -1 ? 'hand-down-filled' : 'hand-down'" /><text>{{ review.dislikes || 0 }}</text>
          </button>
          <button class="review-action" role="button" tabindex="0" @click="startReply(review)" @keydown.enter.prevent="startReply(review)"
            @keydown.space.prevent="startReply(review)">回复<text v-if="review.replies?.length"> {{ review.replies.length }}</text></button>
        </view>
        <view v-if="review.replies?.length" class="reply-list">
          <view v-for="reply in review.replies" :key="reply.id" class="reply-entry">
            <view class="reply-author"><text>{{ reply.own ? '我的回复' : reply.name }}</text><text class="review-date">{{ reply.date }}</text></view>
            <text v-if="reply.own && ['pending', 'rejected'].includes(reply.status)" class="review-status" :class="reply.status">
              {{ reply.status === 'pending' ? '待审核 · 仅自己可见' : '已退回 · 仅自己可见' }}
            </text>
            <text class="reply-text">{{ reply.text }}</text>
          </view>
        </view>
      </view>
    </view>
    <view v-else-if="!editing" class="review-empty">
      <view class="empty-stars" aria-hidden="true">☆ ☆ ☆ ☆ ☆</view>
      <text class="empty-title">还没有评价</text>
      <text>分量够吗？味道怎么样？说说你的感受吧。</text>
    </view>

    <DetailOverlay v-if="dialog" :key="dialog.kind" :title="dialogTitle" :busy="busy" @close="dialog = null">
      <view v-if="dialog.kind === 'options'" class="review-options">
        <button v-if="dialog.review.id !== 'local'" class="sheet-option" role="button" tabindex="0" @click="startReply(dialog.review)"
          @keydown.enter.prevent="startReply(dialog.review)" @keydown.space.prevent="startReply(dialog.review)">回复评价</button>
        <button v-if="dialog.review.text" class="sheet-option" role="button" tabindex="0" @click="copyReview"
          @keydown.enter.prevent="copyReview" @keydown.space.prevent="copyReview">复制评价</button>
        <button v-if="isOwn(dialog.review)" class="sheet-option" role="button" tabindex="0" @click="editOwn"
          @keydown.enter.prevent="editOwn" @keydown.space.prevent="editOwn">修改我的评价</button>
        <button v-else class="sheet-option report-option" role="button" tabindex="0" :disabled="dialog.review.reported"
          @click="startReport" @keydown.enter.prevent="startReport" @keydown.space.prevent="startReport">{{ dialog.review.reported ? '已举报' : '举报评价' }}</button>
      </view>
      <view v-else class="review-options">
        <text class="muted">{{ dialog.kind === 'report' ? '举报原因只会提交给管理员。' : '回复通过审核后会显示在这条评价下方。' }}</text>
        <textarea v-model="message" class="review-input" :maxlength="200" :aria-label="dialog.kind === 'report' ? '举报原因' : '回复内容'"
          :placeholder="dialog.kind === 'report' ? '请说明举报原因' : '写下你的回复'" :disabled="busy" />
        <text v-if="error" class="form-error" role="alert">{{ error }}</text>
        <button class="save-review" role="button" tabindex="0" :disabled="!message.trim() || busy"
          @click="sendMessage" @keydown.enter.prevent="sendMessage" @keydown.space.prevent="sendMessage">{{ dialog.kind === 'report' ? '提交举报' : '提交审核' }}</button>
      </view>
    </DetailOverlay>
  </view>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { readLocalReviews, reviewsFor, saveLocalReview } from '../data/canteen.js'
import { refreshCatalog } from '../data/catalog.js'
import { fetchWindowReviews, publishWindowReview, sendReviewAction } from '../data/reviewInteractions.js'
import DetailOverlay from './DetailOverlay.vue'
import UiIcon from './UiIcon.vue'

const props = defineProps({ stall: { type: Object, required: true }, personal: { type: Object, required: true } })
const emit = defineEmits(['change'])
const localReviews = ref(readLocalReviews())
const remote = ref(null)
const editing = ref(false)
const draftRating = ref(0)
const draftText = ref('')
const busy = ref(false)
const dialog = ref(null)
const message = ref('')
const error = ref('')
let revision = 0
let held = false

const local = computed(() => localReviews.value[props.stall.id])
const reviews = computed(() => {
  if (!remote.value) return reviewsFor(props.stall, localReviews.value)
  return local.value && !local.value.remoteId && !remote.value.some(review => review.own)
    ? [local.value, ...remote.value] : remote.value
})
const currentReview = computed(() => reviews.value.find(isOwn))
const dialogTitle = computed(() => ({ options: '评价选项', reply: '回复 ' + dialog.value.review.name, report: '举报评价' })[dialog.value.kind])
watch(reviews, rows => emit('change', rows), { immediate: true })

watch(() => props.stall.id, async id => {
  const token = ++revision
  try {
    const rows = await fetchWindowReviews(id)
    if (token === revision) remote.value = rows
  } catch { /* Seed and local reviews remain visible when offline. */ }
}, { immediate: true })
onBeforeUnmount(() => { revision++ })

function isOwn(review) {
  return review.own || review.id === 'local' || review.id === local.value?.remoteId
}

function toggleEditor() {
  if (!editing.value) {
    draftRating.value = currentReview.value?.rating || 0
    draftText.value = currentReview.value?.text || ''
  }
  editing.value = !editing.value
}

async function submitReview() {
  if (!draftRating.value || busy.value) return
  const turn = ++revision
  busy.value = true
  const data = { rating: draftRating.value, text: draftText.value.trim(), name: props.personal.name }
  let saved
  try {
    try {
      const rows = await publishWindowReview(props.stall.id, data)
      if (turn !== revision) return
      remote.value = rows
      saved = rows.find(review => review.own)
    } catch (error) {
      if (error.status && error.status !== 404) throw error
    }
    if (turn !== revision) return
    localReviews.value = saveLocalReview(props.stall.id, {
      id: 'local', name: '我的评价', rating: data.rating, text: data.text, remoteId: saved?.id,
      date: saved?.date || new Date().toISOString().slice(5, 10), updatedAt: Date.now()
    })
    editing.value = false
    uni.showToast({ title: saved ? '评价已提交审核' : '评价已保存在本机', icon: 'none' })
    if (saved) void refreshCatalog()
  } catch (failure) {
    if (turn === revision) uni.showToast({ title: failure.message || '保存失败，请重试', icon: 'none' })
  } finally {
    busy.value = false
  }
}

function showOptions(review) {
  if (!dialog.value && !busy.value) dialog.value = { kind: 'options', review }
}

function holdOptions(review) {
  if (dialog.value || busy.value) return
  held = true
  showOptions(review)
}

function endPress(event) {
  // #ifdef H5
  // The touch that opened the sheet can otherwise click a sheet action when it ends.
  if (held) event.preventDefault()
  // #endif
  held = false
}

function startReply(review) {
  if (busy.value || review.id === 'local') return
  message.value = error.value = ''
  dialog.value = { kind: 'reply', review }
}

function startReport() {
  if (busy.value || dialog.value.review.reported) return
  message.value = error.value = ''
  dialog.value = { ...dialog.value, kind: 'report' }
}

function copyReview() {
  uni.setClipboardData({ data: dialog.value.review.text })
  dialog.value = null
}

function editOwn() {
  dialog.value = null
  if (!editing.value) toggleEditor()
}

async function interact(review, action) {
  const turn = ++revision
  busy.value = true
  try {
    const rows = await sendReviewAction(props.stall.id, review.id, action)
    if (turn !== revision) return false
    remote.value = rows
    return true
  } finally {
    busy.value = false
  }
}

async function vote(review, value) {
  if (busy.value) return
  try {
    await interact(review, { action: 'vote', value: review.vote === value ? 0 : value })
  } catch (failure) {
    uni.showToast({ title: failure.message, icon: 'none' })
  }
}

async function sendMessage() {
  const content = message.value.trim()
  if (!content || busy.value) return
  const { kind, review } = dialog.value
  error.value = ''
  try {
    const result = await interact(review, kind === 'reply'
      ? { action: 'reply', text: content, name: props.personal.name }
      : { action: 'report', reason: content })
    if (!result) return
    dialog.value = null
    uni.showToast({ title: kind === 'reply' ? '回复已提交审核' : '举报已提交', icon: 'none' })
  } catch (failure) {
    error.value = failure.message
  }
}
</script>

<style scoped>
.window-reviews { min-width: 0; }
.detail-heading { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin-bottom: 10px; }
.detail-title { font-size: 21px; font-weight: 800; }
.muted, .review-empty { color: var(--muted); font-size: 12px; }
.review-list { display: grid; gap: 8px; }
.review-empty { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 21px 10px 25px; text-align: center; border-radius: 20px; background: var(--surface); border: 1px solid var(--line); }
.empty-stars { color: var(--rating-ink); font-size: 22px; line-height: 1.3; }
.empty-title { color: var(--ink); font-size: 16px; font-weight: 760; }
.review-trigger { padding: 8px 13px; border-radius: 12px; background: var(--accent-tint); color: var(--accent-ink); font-size: 13px; font-weight: 750; }
.review-editor, .review-item { padding: 11px 12px; border: 1px solid var(--line); border-radius: 15px; background: var(--surface); }
.review-item { user-select: none; -webkit-touch-callout: none; }
.review-editor { margin-bottom: 10px; background: var(--surface-alt); }
.editor-label { font-size: 13px; font-weight: 750; }
.star-picker, .review-top { display: flex; align-items: center; gap: 8px; }
.star-picker { gap: 4px; margin: 4px 0 8px; }
.star-button { width: 40px; height: 44px; color: var(--muted); font-size: 27px; line-height: 1.35; }
.star-button.filled, .picked-rating { color: var(--rating-ink); }
.picked-rating { font-size: 13px; font-weight: 750; }
.review-input { display: block; width: 100%; min-height: 82px; padding: 8px; border: 1px solid var(--line); border-radius: 9px; background: var(--surface-alt); color: var(--ink); font-size: 13px; }
.editor-footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
.save-review { padding: 7px 10px; border-radius: 8px; background: var(--accent-tint); color: var(--accent-ink); font-size: 12px; font-weight: 700; }
.review-avatar { display: grid; place-items: center; width: 32px; height: 32px; flex-shrink: 0; border-radius: 50%; background: var(--surface-alt); color: var(--muted); font-weight: 750; }
.review-avatar.own { background: var(--accent-tint); color: var(--accent-ink); }
.review-author { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 1px; }
.review-name { overflow-wrap: anywhere; font-size: 13px; font-weight: 750; }
.review-stars { color: var(--rating-ink); font-size: 10px; letter-spacing: 1px; }
.review-date { color: var(--muted); font-size: 11px; }
.review-text, .reply-text { display: block; margin-top: 7px; color: var(--ink); font-size: 13px; overflow-wrap: anywhere; }
.review-more { width: 32px; height: 32px; border-radius: 7px; background: var(--surface-alt); color: var(--muted); font-size: 19px; line-height: 1; }
.review-actions { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
.review-action { min-height: 32px; padding: 4px 7px; border: 1px solid var(--line); border-radius: 8px; color: var(--muted); font-size: 12px; }
.review-action.review-vote { display: inline-flex; min-width: 45px; min-height: 37px; align-items: center; justify-content: center; gap: 4px; font-variant-numeric: tabular-nums; }
.review-vote .ui-icon { font-size: 17px; }
.review-action.active { border-color: var(--accent-ink); background: var(--accent-tint); color: var(--accent-ink); font-weight: 700; }
.reply-list { display: grid; gap: 5px; margin-top: 8px; padding: 5px 8px; border-left: 2px solid var(--line); background: var(--surface-alt); }
.reply-entry { padding: 4px 0; }
.reply-author { display: flex; align-items: baseline; gap: 8px; font-size: 12px; font-weight: 700; }
.reply-text { margin-top: 1px; }
.review-options { display: grid; gap: 7px; }
.sheet-option { padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface-alt); color: var(--ink); text-align: left; font-weight: 650; }
.sheet-option.report-option, .form-error { color: var(--price-ink); }
@media (min-width: 700px) { .detail-title { font-size: 24px; } }
</style>
