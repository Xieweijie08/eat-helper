<template>
  <view class="diet-settings">
    <view class="diet-modes" aria-label="饮食偏好设置">
      <button v-for="item in modes" :key="item.id" class="diet-mode press-feedback" :class="{ active: mode === item.id }"
        role="button" tabindex="0" :aria-pressed="mode === item.id"
        @click="mode = item.id" @keydown.enter.prevent="mode = item.id" @keydown.space.prevent="mode = item.id">
        <text>{{ item.label }}</text><text class="mode-count">{{ diet[item.id].length }}</text>
      </button>
    </view>
    <text class="diet-intro">{{ mode === 'avoid' ? '随心会排除含有、可能含有或配料不明的菜品。' : '随心会优先抽中符合更多喜好的菜品。' }}</text>

    <view v-for="group in groups" :key="group.label" class="diet-group">
      <text class="diet-group-title">{{ group.label }}</text>
      <view class="diet-tags">
        <button v-for="option in group.options" :key="option.id" class="diet-tag press-feedback"
          :class="{ selected: diet[mode].includes(option.id) }" :disabled="blocked(option.id)"
          role="button" :tabindex="blocked(option.id) ? -1 : 0" :aria-disabled="blocked(option.id)"
          :aria-pressed="diet[mode].includes(option.id)" :aria-label="optionLabel(option)"
          @click="toggle(option.id)" @keydown.enter.prevent="toggle(option.id)" @keydown.space.prevent="toggle(option.id)">
          <UiIcon v-if="diet[mode].includes(option.id)" name="check" />
          <text>{{ option.label }}</text>
        </button>
      </view>
    </view>
    <view class="diet-note">
      <text>同一标签只能选作忌口或喜好。取消已选标签后，可以换到另一侧。</text>
      <text>菜单仅含品类和口味，尚未核实配料。选择肉类或过敏原忌口后，配料不明的菜品将不参与抽取。有食物过敏时，请直接向窗口确认配料和交叉接触情况。</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { avoidanceGroups, normalizeDiet, preferenceGroups } from '../data/diet.js'
import UiIcon from './UiIcon.vue'

const props = defineProps({ diet: { type: Object, required: true } })
const emit = defineEmits(['change'])
const mode = ref('avoid')
const modes = [{ id: 'avoid', label: '忌口' }, { id: 'prefer', label: '喜好' }]
const groups = computed(() => mode.value === 'avoid' ? avoidanceGroups : preferenceGroups)
const otherMode = computed(() => mode.value === 'avoid' ? 'prefer' : 'avoid')

function blocked(id) {
  return props.diet[otherMode.value].includes(id)
}

function optionLabel(option) {
  if (!blocked(option.id)) return option.label
  return option.label + (otherMode.value === 'avoid' ? '，已列入忌口' : '，已列入喜好')
}

function toggle(id) {
  if (blocked(id)) return

  const selected = props.diet[mode.value]
  const tags = selected.includes(id) ? selected.filter(tag => tag !== id) : [...selected, id]
  emit('change', normalizeDiet({ ...props.diet, [mode.value]: tags }))
}
</script>

<style scoped>
.diet-settings { display: grid; gap: 13px; }
.diet-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; padding: 4px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface-alt); }
.diet-mode { display: flex; min-height: 39px; align-items: center; justify-content: center; gap: 7px; border: 1px solid transparent; border-radius: 8px; color: var(--muted); font-weight: 700; }
.diet-mode.active { border-color: var(--line); background: var(--surface); color: var(--accent-ink); }
.mode-count { color: inherit; font-size: 12px; }
.diet-intro { color: var(--muted); font-size: 13px; }
.diet-group { display: grid; gap: 7px; }
.diet-group-title { color: var(--ink); font-size: 13px; font-weight: 780; }
.diet-tags { display: flex; flex-wrap: wrap; gap: 7px; }
.diet-tag { display: inline-flex; min-height: 36px; align-items: center; gap: 3px; padding: 5px 9px; border: 1px solid var(--line); border-radius: 9px; background: var(--surface-alt); color: var(--ink); font-size: 13px; }
.diet-tag.selected { border-color: var(--accent-ink); background: var(--accent-tint); color: var(--accent-ink); font-weight: 750; }
.diet-tag[disabled] { background: var(--surface-alt); color: var(--muted); opacity: .42; }
.diet-note { display: grid; gap: 5px; padding-top: 10px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
</style>
