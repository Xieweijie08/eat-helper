import { randomUUID } from 'node:crypto'

function invalid(status, message) {
  throw Object.assign(new Error(message), { status })
}

function clean(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function dayStamp(date) {
  return date.slice(5, 10)
}

export function setupReviews(db, readWindow, transaction, onPending) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS community_reviews (
      id TEXT PRIMARY KEY, stall_id TEXT NOT NULL REFERENCES windows(id), device TEXT NOT NULL,
      name TEXT NOT NULL, rating INTEGER NOT NULL, body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', review_reason TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL,
      UNIQUE (stall_id,device)
    );
    CREATE TABLE IF NOT EXISTS review_votes (
      stall_id TEXT NOT NULL REFERENCES windows(id), review_id TEXT NOT NULL, device TEXT NOT NULL,
      value INTEGER NOT NULL, PRIMARY KEY (stall_id,review_id,device)
    );
    CREATE TABLE IF NOT EXISTS review_replies (
      id TEXT PRIMARY KEY, stall_id TEXT NOT NULL REFERENCES windows(id), review_id TEXT NOT NULL,
      name TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL,
      device TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', review_reason TEXT NOT NULL DEFAULT '',
      ai_status TEXT NOT NULL DEFAULT '', ai_result TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS review_replies_by_window ON review_replies(stall_id, review_id);
    CREATE TABLE IF NOT EXISTS review_reports (
      id TEXT PRIMARY KEY, stall_id TEXT NOT NULL REFERENCES windows(id), review_id TEXT NOT NULL,
      device TEXT NOT NULL, reason TEXT NOT NULL, state TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE (stall_id,review_id,device)
    );
    CREATE TABLE IF NOT EXISTS hidden_reviews (
      stall_id TEXT NOT NULL REFERENCES windows(id), review_id TEXT NOT NULL, PRIMARY KEY (stall_id,review_id)
    );
  `)
  const reviewColumns = new Set(db.prepare('PRAGMA table_info(community_reviews)').all().map(column => column.name))
  if (!reviewColumns.has('status')) {
    db.exec("ALTER TABLE community_reviews ADD COLUMN status TEXT NOT NULL DEFAULT 'approved'")
  }
  if (!reviewColumns.has('review_reason')) {
    db.exec("ALTER TABLE community_reviews ADD COLUMN review_reason TEXT NOT NULL DEFAULT ''")
  }

  for (const table of ['community_reviews', 'review_replies']) {
    const columns = new Set(db.prepare('PRAGMA table_info(' + table + ')').all().map(column => column.name))
    if (table === 'review_replies') {
      if (!columns.has('device')) db.exec("ALTER TABLE review_replies ADD COLUMN device TEXT NOT NULL DEFAULT ''")
      if (!columns.has('status')) db.exec("ALTER TABLE review_replies ADD COLUMN status TEXT NOT NULL DEFAULT 'approved'")
      if (!columns.has('review_reason')) db.exec("ALTER TABLE review_replies ADD COLUMN review_reason TEXT NOT NULL DEFAULT ''")
    }
    if (!columns.has('ai_status')) db.exec("ALTER TABLE " + table + " ADD COLUMN ai_status TEXT NOT NULL DEFAULT ''")
    if (!columns.has('ai_result')) db.exec("ALTER TABLE " + table + " ADD COLUMN ai_result TEXT NOT NULL DEFAULT ''")
  }

  const stored = db.prepare('SELECT id, name, rating, body AS text, status, review_reason, updated_at, device FROM community_reviews WHERE stall_id = ? ORDER BY updated_at DESC')
  const hidden = db.prepare('SELECT review_id FROM hidden_reviews WHERE stall_id = ?')
  const replyRows = db.prepare(`SELECT id, review_id, name, body AS text, created_at AS date, device, status, review_reason
    FROM review_replies WHERE stall_id = ? AND (status = 'approved' OR device = ?) ORDER BY created_at, rowid`)
  const aggregated = db.prepare(`SELECT review_id, SUM(value = 1) AS likes, SUM(value = -1) AS dislikes,
    MAX(CASE WHEN device = ? THEN value END) AS vote FROM review_votes WHERE stall_id = ? GROUP BY review_id`)
  const deviceReports = db.prepare('SELECT review_id FROM review_reports WHERE stall_id = ? AND device = ?')

  function allReviews(stall) {
    const entries = stored.all(stall.id).map(({ updated_at, ...row }) => ({ ...row, date: dayStamp(updated_at) }))
    return [...entries, ...(stall.reviews || []).map(review => ({ ...review, status: 'approved' }))]
  }

  function visibleReviews(stall) {
    const blocked = new Set(hidden.all(stall.id).map(row => row.review_id))
    return allReviews(stall).filter(review => review.status === 'approved' && !blocked.has(review.id))
  }

  function publicReviews(stall) {
    return visibleReviews(stall).map(({ device, status, review_reason, ...review }) => review)
  }

  function list(stall, device) {
    const votes = new Map(aggregated.all(device, stall.id).map(row => [row.review_id, row]))
    const reported = new Set(deviceReports.all(stall.id, device).map(row => row.review_id))
    const replies = new Map()
    for (const { review_id, device: author, status, review_reason, ...reply } of replyRows.all(stall.id, device)) {
      if (!replies.has(review_id)) replies.set(review_id, [])
      replies.get(review_id).push({ ...reply, own: author === device, date: dayStamp(reply.date),
        ...(author === device ? { status, reason: review_reason } : {}) })
    }
    const blocked = new Set(hidden.all(stall.id).map(row => row.review_id))
    const listed = allReviews(stall).filter(review => !blocked.has(review.id) && (review.status === 'approved' || review.device === device))
    return listed.map(({ device: author, status, review_reason, ...review }) => ({
      ...review, own: author === device, reported: reported.has(review.id), vote: votes.get(review.id)?.vote || 0,
      likes: votes.get(review.id)?.likes || 0, dislikes: votes.get(review.id)?.dislikes || 0,
      replies: replies.get(review.id) || [],
      ...(author === device ? { status, reason: review_reason } : {})
    }))
  }

  function save(stall, device, input) {
    if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) invalid(400, '请选择 1–5 星')
    const existing = db.prepare('SELECT id FROM community_reviews WHERE stall_id = ? AND device = ?').get(stall.id, device)
    if (existing && db.prepare('SELECT 1 FROM hidden_reviews WHERE stall_id = ? AND review_id = ?').get(stall.id, existing.id)) {
      invalid(409, '这条评价正在等待管理员处理')
    }
    db.prepare(`INSERT INTO community_reviews
      (id, stall_id, device, name, rating, body, status, review_reason, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', '', ?)
      ON CONFLICT(stall_id, device) DO UPDATE SET name=excluded.name, rating=excluded.rating, body=excluded.body,
      status='pending', review_reason='', updated_at=excluded.updated_at`)
      .run(randomUUID(), stall.id, device, clean(input.name, 20) || '校园食客', input.rating, clean(input.text, 160), new Date().toISOString())
    const saved = db.prepare('SELECT id FROM community_reviews WHERE stall_id = ? AND device = ?').get(stall.id, device)
    onPending?.('review', saved.id)
    return list(stall, device)
  }

  function interact(stall, id, device, input) {
    const review = visibleReviews(stall).find(item => item.id === id)
    if (!review) invalid(404, '这条评价已不可用')
    if (input.action === 'vote') {
      if (![1, 0, -1].includes(input.value)) invalid(400, '评分按钮无效')
      if (input.value === 0) db.prepare('DELETE FROM review_votes WHERE stall_id = ? AND review_id = ? AND device = ?').run(stall.id, id, device)
      else db.prepare(`INSERT INTO review_votes VALUES (?, ?, ?, ?)
        ON CONFLICT(stall_id,review_id,device) DO UPDATE SET value=excluded.value`).run(stall.id, id, device, input.value)
    } else if (input.action === 'reply') {
      const message = clean(input.text, 200)
      if (!message) invalid(400, '请填写回复内容')
      const replyId = randomUUID()
      db.prepare(`INSERT INTO review_replies
        (id, stall_id, review_id, name, body, created_at, device, status, review_reason)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', '')`)
        .run(replyId, stall.id, id, clean(input.name, 20) || '校园食客', message, new Date().toISOString(), device)
      onPending?.('reply', replyId)
    } else if (input.action === 'report') {
      if (review.device === device) invalid(400, '请选择其他用户的评价')
      const reason = clean(input.reason, 200)
      if (!reason) invalid(400, '请填写举报原因')
      db.prepare("INSERT INTO review_reports VALUES (?, ?, ?, ?, ?, 'pending', ?) ON CONFLICT(stall_id,review_id,device) DO NOTHING")
        .run(randomUUID(), stall.id, id, device, reason, new Date().toISOString())
    } else invalid(400, '评价操作无效')
    return list(stall, device)
  }

  function parseAi(row) {
    const { ai_status, ai_result, ...item } = row
    let ai = null
    try { ai = ai_result ? JSON.parse(ai_result) : null } catch { /* Ignore malformed legacy metadata. */ }
    return { ...item, aiStatus: ai_status, ai }
  }

  function moderation(state) {
    if (!['pending', 'approved', 'rejected'].includes(state)) invalid(400, '评价审核状态无效')
    const where = 'WHERE status = ?'
    const items = db.prepare(`SELECT id, stall_id, name, rating, body AS text, status, review_reason AS reason,
      updated_at, ai_status, ai_result, 'review' AS type FROM community_reviews ${where}
      UNION ALL SELECT id, stall_id, name, NULL AS rating, body AS text, status, review_reason AS reason,
      created_at AS updated_at, ai_status, ai_result, 'reply' AS type FROM review_replies ${where}
      ORDER BY updated_at DESC LIMIT 200`).all(state, state).map(review => parseAi({
      ...review, stall: readWindow(review.stall_id)?.name || '已删除窗口'
    }))
    const counts = db.prepare(`SELECT status, COUNT(*) AS total FROM (
      SELECT status FROM community_reviews UNION ALL SELECT status FROM review_replies
    ) GROUP BY status`).all()
    return { items, counts, count: counts.find(row => row.status === 'pending')?.total || 0 }
  }

  function resolveReview(id, input) {
    if (!['approved', 'rejected'].includes(input.status)) invalid(400, '评价审核操作无效')
    const reason = clean(input.reason, 300)
    if (input.status === 'rejected' && !reason) invalid(400, '退回内容时请填写原因')
    const table = input.type === 'reply' ? 'review_replies' : 'community_reviews'
    const review = db.prepare('SELECT status FROM ' + table + ' WHERE id = ?').get(id)
    if (!review) invalid(404, '评价记录不存在')
    if (review.status !== 'pending') invalid(409, '这条内容已经审核')
    db.prepare('UPDATE ' + table + ' SET status = ?, review_reason = ? WHERE id = ?')
      .run(input.status, input.status === 'approved' ? '' : reason, id)
    return { ok: true }
  }

  function pendingContent(type, id) {
    const table = type === 'reply' ? 'review_replies' : 'community_reviews'
    const row = db.prepare('SELECT id, stall_id, name, body AS text, status FROM ' + table + ' WHERE id = ?').get(id)
    if (!row || row.status !== 'pending') return null
    return { kind: type === 'reply' ? '评价回复' : '学生评价', text: row.text,
      payload: { author: row.name, stall: readWindow(row.stall_id)?.name || '' } }
  }

  function setAi(type, id, status, result) {
    const table = type === 'reply' ? 'review_replies' : 'community_reviews'
    db.prepare('UPDATE ' + table + ' SET ai_status = ?, ai_result = ? WHERE id = ?')
      .run(status, result ? JSON.stringify(result) : '', id)
  }

  function approveByAi(type, id) {
    return transaction(() => {
      const table = type === 'reply' ? 'review_replies' : 'community_reviews'
      const row = db.prepare('SELECT status FROM ' + table + ' WHERE id = ?').get(id)
      if (row?.status !== 'pending') return false
      db.prepare("UPDATE " + table + " SET status = 'approved', review_reason = '' WHERE id = ?").run(id)
      return true
    })
  }

  function reports(state) {
    if (!['pending', 'done'].includes(state)) invalid(400, '举报状态无效')
    const rows = db.prepare('SELECT id, stall_id, review_id, reason, state, created_at FROM review_reports WHERE state = ? ORDER BY created_at DESC LIMIT 150').all(state)
    const count = db.prepare("SELECT COUNT(*) AS total FROM review_reports WHERE state = 'pending'").get().total
    return { count, items: rows.map(row => {
      const stall = readWindow(row.stall_id)
      const review = stall && allReviews(stall).find(item => item.id === row.review_id)
      return { id: row.id, stall: stall?.name, author: review?.name, review: review?.text, rating: review?.rating,
        reason: row.reason, date: row.created_at, hidden: Boolean(db.prepare('SELECT 1 FROM hidden_reviews WHERE stall_id = ? AND review_id = ?').get(row.stall_id, row.review_id)) }
    }) }
  }

  function resolveReport(id, action) {
    if (!['dismiss', 'hide'].includes(action)) invalid(400, '处理方式无效')
    return transaction(() => {
      const row = db.prepare('SELECT stall_id, review_id, state FROM review_reports WHERE id = ?').get(id)
      if (!row) invalid(404, '举报记录不存在')
      if (row.state !== 'pending') invalid(409, '该举报已处理')
      if (action === 'hide') {
        db.prepare('INSERT OR IGNORE INTO hidden_reviews VALUES (?, ?)').run(row.stall_id, row.review_id)
        db.prepare("UPDATE review_reports SET state = 'done' WHERE stall_id = ? AND review_id = ?").run(row.stall_id, row.review_id)
      } else db.prepare("UPDATE review_reports SET state = 'done' WHERE id = ?").run(id)
      return { ok: true }
    })
  }

  return { list, save, interact, publicReviews, moderation, resolveReview, pendingContent, setAi, approveByAi, reports, resolveReport }
}
