import { normalizeAppearance } from './appearance.js'
import { normalizeDiet } from './diet.js'

const storageKey = 'campus-canteen-personal'

export function readPersonal() {
  const data = uni.getStorageSync(storageKey) || {}
  return {
    name: data.name || '',
    department: data.department || '',
    ...normalizeAppearance(data),
    diet: normalizeDiet(data.diet),
    favorites: data.favorites || [],
    visits: data.visits || []
  }
}

export function updatePersonal(changes) {
  const next = { ...readPersonal(), ...changes }
  next.diet = normalizeDiet(next.diet)
  uni.setStorageSync(storageKey, next)
  return next
}

export function isFavorite(personal, kind, id) {
  return personal.favorites.some(item => item.kind === kind && item.id === id)
}

export function toggleFavorite(kind, id) {
  const personal = readPersonal()
  const favorites = personal.favorites.filter(item => item.kind !== kind || item.id !== id)
  if (favorites.length === personal.favorites.length) {
    favorites.unshift({ kind, id })
  }
  return updatePersonal({ favorites })
}

export function recordVisit(kind, id) {
  const visits = readPersonal().visits.filter(item => item.kind !== kind || item.id !== id)
  visits.unshift({ kind, id, at: Date.now() })
  return updatePersonal({ visits: visits.slice(0, 50) })
}
