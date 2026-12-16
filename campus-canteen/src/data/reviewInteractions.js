import { requestApi } from './catalog.js'

const deviceKey = 'campus-canteen-review-device'
let device

function identify() {
  if (device) return device
  try {
    const saved = uni.getStorageSync(deviceKey)
    if (typeof saved === 'string' && /^[a-f0-9]{32}$/.test(saved)) { device = saved; return device }
  } catch { /* Use an in-memory identifier if storage is unavailable. */ }
  device = Array.from({ length: 4 }, () => Math.floor(Math.random() * 0x100000000).toString(16).padStart(8, '0')).join('')
  try { uni.setStorageSync(deviceKey, device) } catch { /* The current session still has an identifier. */ }
  return device
}

function reviewsApi(stallId, tail, data) {
  return requestApi('/api/reviews/' + encodeURIComponent(stallId) + tail, data ? 'POST' : 'GET', data, { 'X-Canteen-Device': identify() })
    .then(response => response.reviews)
}

export const fetchWindowReviews = stallId => reviewsApi(stallId, '')
export const publishWindowReview = (stallId, data) => reviewsApi(stallId, '', data)
export const sendReviewAction = (stallId, reviewId, action) => reviewsApi(stallId, '/' + encodeURIComponent(reviewId), action)
