<template>
  <view class="theme-settings">
    <view class="theme-setting">
      <text class="setting-label">显示模式</text>
      <view class="mode-toggle">
        <button v-for="mode in modes" :key="mode.id" class="mode-choice press-feedback" :class="{ selected: mode.id === personal.mode }"
          role="button" tabindex="0" :aria-pressed="mode.id === personal.mode" @click="pick({ mode: mode.id }, $event)"
          @keydown.enter.prevent="pick({ mode: mode.id })" @keydown.space.prevent="pick({ mode: mode.id })">
          <view class="mode-mark" :class="mode.id" /><text>{{ mode.label }}</text>
        </button>
      </view>
    </view>

    <view class="theme-setting">
      <text class="setting-label">配色</text>
      <view class="preset-grid">
        <button v-for="theme in themes" :key="theme.id" class="preset press-feedback" :class="{ selected: theme.id === personal.theme }"
          role="button" tabindex="0" :aria-pressed="theme.id === personal.theme"
          @click="pick({ theme: theme.id }, $event)" @keydown.enter.prevent="pick({ theme: theme.id })"
          @keydown.space.prevent="pick({ theme: theme.id })">
          <view class="preset-preview" :style="{ backgroundColor: theme.base }">
            <view class="preset-accent" :style="{ backgroundColor: theme.color }" />
            <view class="preset-surface" />
          </view>
          <view class="preset-caption">
            <text>{{ theme.label }}</text><UiIcon v-if="theme.id === personal.theme" name="check" />
          </view>
        </button>
      </view>
    </view>

    <view class="theme-setting">
      <button class="custom-toggle" role="button" tabindex="0" :aria-expanded="showCustom" @click="showCustom = !showCustom"
        @keydown.enter.prevent="showCustom = !showCustom" @keydown.space.prevent="showCustom = !showCustom">
        <view class="custom-label"><UiIcon name="palette" /><text>自定义配色</text></view>
        <view class="custom-meta">
          <text v-if="personal.theme === 'custom'">使用中</text>
          <UiIcon :name="showCustom ? 'arrow-down' : 'arrow-right'" />
        </view>
      </button>
      <view v-if="showCustom" class="custom-form">
        <view class="custom-preview" :style="customTokens">
          <view class="custom-preview-color" />
          <text>配色预览</text><text class="custom-preview-muted">主色与底色</text>
        </view>
        <view class="color-fields">
          <view>
            <text class="field-caption">主色</text>
            <view class="hex-field">
              <view class="hex-swatch" :style="{ backgroundColor: parseHex(accent) || personal.customAccent }" />
              <input v-model="accent" maxlength="7" aria-label="主色" placeholder="#e4663e"
                @blur="accent = $event.detail.value" />
            </view>
          </view>
          <view>
            <text class="field-caption">底色色调</text>
            <view class="hex-field">
              <view class="hex-swatch" :style="{ backgroundColor: parseHex(base) || personal.customBase }" />
              <input v-model="base" maxlength="7" aria-label="底色色调" placeholder="#efe3d2"
                @blur="base = $event.detail.value" />
            </view>
          </view>
        </view>
        <text v-if="error" class="color-error" role="alert">{{ error }}</text>
        <button class="apply-custom press-feedback" role="button" tabindex="0" @click="applyCustom($event)"
          @keydown.enter.prevent="applyCustom()" @keydown.space.prevent="applyCustom()">应用自定义</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { appearanceTokens, parseHex, themes } from '../data/appearance.js'
import UiIcon from './UiIcon.vue'

const props = defineProps({ personal: { type: Object, required: true } })
const emit = defineEmits(['apply'])
const modes = [
  { id: 'light', label: '浅色' },
  { id: 'dark', label: '暗色' }
]
const showCustom = ref(props.personal.theme === 'custom')
const accent = ref(props.personal.customAccent)
const base = ref(props.personal.customBase)
const error = ref('')
const customTokens = computed(() => appearanceTokens({
  ...props.personal,
  theme: 'custom',
  customAccent: parseHex(accent.value) || props.personal.customAccent,
  customBase: parseHex(base.value) || props.personal.customBase
}))

function pick(changes, event) {
  emit('apply', changes, event)
}

function applyCustom(event) {
  const customAccent = parseHex(accent.value)
  const customBase = parseHex(base.value)
  if (!customAccent || !customBase) {
    error.value = '请输入 6 位十六进制颜色，例如 #e4663e。'
    return
  }
  error.value = ''
  pick({ theme: 'custom', customAccent, customBase }, event)
}
</script>

<style scoped>
.theme-settings { display: grid; gap: 20px; }
.setting-label { display: block; margin-bottom: 8px; color: var(--ink); font-size: 13px; font-weight: 750; }
.mode-toggle { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; padding: 4px; border-radius: 12px; background: var(--surface-alt); }
.mode-choice { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 39px; border: 1px solid transparent; border-radius: 8px; color: var(--muted); font-size: 14px; }
.mode-choice.selected { border-color: var(--line); background: var(--surface); color: var(--ink); font-weight: 750; }
.mode-mark { width: 15px; height: 15px; border: 1.5px solid currentColor; border-radius: 50%; }
.mode-mark.dark { border-right-width: 5px; transform: rotate(-28deg); }
.preset-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.preset { min-width: 0; overflow: hidden; border: 1px solid var(--line); border-radius: 11px; text-align: left; color: var(--ink); }
.preset.selected { border-color: var(--accent-ink); }
.preset-preview { position: relative; overflow: hidden; height: 48px; }
.preset-accent { position: absolute; inset: 0 47% 0 0; }
.preset-surface { position: absolute; right: 9px; bottom: 9px; width: 38%; height: 11px; border: 1px solid rgba(0,0,0,.08); border-radius: 5px; background: #fffefa; }
.preset-caption { display: flex; height: 32px; align-items: center; justify-content: space-between; gap: 2px; padding: 0 7px; white-space: nowrap; font-size: 12px; font-weight: 650; }
.preset-caption .ui-icon { color: var(--accent-ink); font-size: 14px; }
.custom-toggle { display: flex; width: 100%; min-height: 47px; align-items: center; justify-content: space-between; gap: 8px; padding: 0 11px; border: 1px solid var(--line); border-radius: 11px; background: var(--surface-alt); color: var(--ink); font-weight: 720; }
.custom-label, .custom-meta { display: flex; align-items: center; gap: 7px; }
.custom-label .ui-icon { color: var(--accent-ink); font-size: 19px; }
.custom-meta { color: var(--muted); font-size: 12px; font-weight: 500; }
.custom-form { display: grid; gap: 11px; margin-top: 10px; }
.custom-preview { display: flex; min-height: 45px; align-items: center; gap: 8px; padding: 7px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--page-bg); color: var(--ink); font-size: 13px; font-weight: 720; }
.custom-preview-color { width: 18px; height: 18px; border-radius: 5px; background: var(--accent-main); }
.custom-preview-muted { margin-left: auto; color: var(--muted); font-size: 11px; font-weight: 500; }
.color-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.field-caption { display: block; margin-bottom: 4px; color: var(--muted); font-size: 12px; }
.hex-field { display: flex; align-items: center; gap: 6px; padding: 0 7px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface-alt); }
.hex-swatch { width: 14px; height: 14px; flex-shrink: 0; border: 1px solid var(--line); border-radius: 4px; }
.hex-field input { flex: 1; min-width: 0; height: 40px; color: var(--ink); font-size: 13px; }
.color-error { color: var(--price-ink); font-size: 12px; }
.apply-custom { justify-self: start; min-height: 41px; padding: 0 12px; border-radius: 9px; background: var(--accent-tint); color: var(--accent-ink); font-weight: 750; }
</style>
