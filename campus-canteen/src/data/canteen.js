export { dishes, stalls } from './menu.js'

export function dishLabels(dish) {
  return [...new Set([dish.category, dish.tag, ...(dish.tags || [])].filter(Boolean))]
}

export function dishPortions(dish) {
  return Array.isArray(dish?.portions)
    ? dish.portions.filter(portion => portion && typeof portion.name === 'string' && Number.isFinite(portion.price))
    : []
}

export function dishPriceText(dish) {
  const portions = dishPortions(dish)
  if (portions.length) return portions.map(portion => portion.name + ' ¥' + portion.price).join(' / ')
  return dish?.price == null ? '价格待补' : '¥' + dish.price
}

const reviewsKey = 'campus-canteen-draft-reviews'

export function readLocalReviews() {
  return uni.getStorageSync(reviewsKey) || {}
}

export function saveLocalReview(stallId, review) {
  const reviews = { ...readLocalReviews(), [stallId]: review }
  uni.setStorageSync(reviewsKey, reviews)
  return reviews
}

export function reviewsFor(stall, localReviews) {
  const local = localReviews[stall.id]
  return local && !local.remoteId ? [local, ...stall.reviews] : stall.reviews
}

export function averageRating(reviews) {
  if (!reviews.length) return '—'
  return (reviews.reduce((total, review) => total + review.rating, 0) / reviews.length).toFixed(1)
}

export function stallLocation(stall) {
  return [stall.canteen, stall.floor, stall.number].filter(Boolean).join(' · ')
}
