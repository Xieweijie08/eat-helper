import { tagDish } from './dishTags.js'
import { computed, shallowRef } from 'vue'
import { dishes as initialDishes, stalls as initialStalls } from './canteen.js'

const configuredApi = import.meta.env.VITE_CANTEEN_API?.trim().replace(/\/$/, '')
let apiBase = configuredApi || null
// #ifdef H5
apiBase = configuredApi || ''
// #endif

const catalog = shallowRef({ stalls: initialStalls, dishes: initialDishes })
export const stalls = computed(() => catalog.value.stalls)
export const dishes = computed(() => catalog.value.dishes)
export const stallsById = computed(() => Object.fromEntries(stalls.value.map(stall => [stall.id, stall])))
export const dishesById = computed(() => Object.fromEntries(dishes.value.map(dish => [dish.id, dish])))
export const categories = computed(() => ['全部', ...new Set(dishes.value.map(dish => dish.category).filter(Boolean))])
export const canteens = computed(() => ['全部食堂', ...new Set(stalls.value.map(stall => stall.canteen))])
let pending

function apiCall(path, run) {
  if (apiBase === null) return Promise.reject(new Error('当前版本未设置投稿服务器'))
  return new Promise((resolve, reject) => {
    run(apiBase + path, response => {
      let data = response.data
      if (typeof data === 'string') {
        try { data = JSON.parse(data) } catch { data = null }
      }
      if (response.statusCode >= 200 && response.statusCode < 300 && data && typeof data === 'object') resolve(data)
      else reject(Object.assign(new Error(data?.error || '投稿服务暂不可用，请稍后重试'), { status: response.statusCode }))
    }, () => reject(new Error('无法连接投稿服务，请检查网络后重试')))
  })
}

export function requestApi(path, method = 'GET', data, header) {
  return apiCall(path, (url, success, fail) => uni.request({ url, method, data, header, success, fail, timeout: 8000 }))
}

export function uploadApi(path, filePath, formData) {
  return apiCall(path, (url, success, fail) => uni.uploadFile({
    url, filePath, name: 'file', formData, success, fail, timeout: 20000
  }))
}

function mediaUrls(items) {
  return items.map(item => ({ ...item, image: item.image?.startsWith('/media/') ? apiBase + item.image : item.image }))
}

export function refreshCatalog() {
  if (pending) return pending
  pending = requestApi('/api/catalog').then(data => {
    if (Array.isArray(data.stalls) && Array.isArray(data.dishes)) {
      catalog.value = { stalls: mediaUrls(data.stalls), dishes: mediaUrls(data.dishes).map(tagDish) }
    }
  }).catch(() => {
    // Keep the last loaded catalog available when offline.
  }).finally(() => { pending = null })
  return pending
}
