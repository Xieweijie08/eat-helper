const key = 'sust-eat-helper-submission-receipts'

export function readSubmissionReceipts() {
  try {
    const entries = uni.getStorageSync(key)
    return Array.isArray(entries) ? entries : []
  } catch {
    return []
  }
}

export function saveSubmissionReceipts(entries) {
  try { uni.setStorageSync(key, entries) } catch { /* A receipt remains available in its current view. */ }
  return entries
}

export function addSubmissionReceipt(result, title) {
  const entry = { id: result.id, status: result.status, title }
  const prior = readSubmissionReceipts().filter(item => item.id !== entry.id)
  return saveSubmissionReceipts([entry, ...prior].slice(0, 10))
}
