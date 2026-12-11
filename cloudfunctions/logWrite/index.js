// logWrite — 写/删记录并维护 recipes 派生字段（cookCount / lastCookedAt）
// 顺序原则：先写事实（记录是主体），后改派生（偏差由 repairCounters 修）
// 云函数端不会自动注入 _openid，必须手动带上 wxContext.OPENID

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const MAX_PHOTOS = 3

exports.main = async (event) => {
  const { action } = event
  const db = cloud.database()
  const _ = db.command
  const openid = cloud.getWXContext().OPENID
  if (!openid) return { errCode: 'NO_OPENID', message: '无法识别用户身份' }

  try {
    if (action === 'add') return await addLog(db, _, event.log || {}, openid)
    if (action === 'remove') return await removeLog(db, _, event.logId, openid)
    return { errCode: 'BAD_ACTION', message: `未知 action: ${action}` }
  } catch (e) {
    return { errCode: 'FAIL', message: e.message || String(e) }
  }
}

// ---------- 新增 ----------
async function addLog(db, _, log, openid) {
  const { title, recipeId = null, photos = [], note = '', rating = null } = log
  if (!title) return { errCode: 'BAD_LOG', message: '记录缺少菜名' }

  // date：零点对齐（月历按此归类）；客户端传 yyyy-mm-dd 或时间戳都接受
  const date = log.date ? new Date(log.date) : new Date()
  date.setHours(0, 0, 0, 0)

  const doc = {
    _openid: openid, // 云函数端必须手动注入
    date,
    title,
    recipeId,
    photos: photos.slice(0, MAX_PHOTOS),
    note,
    rating: rating >= 1 && rating <= 5 ? Math.round(rating) : null,
    createdAt: new Date(),
  }

  // 1. 先写事实
  const { _id } = await db.collection('logs').add({ data: doc })

  // 2. 后改派生（失败不影响事实已写入）
  let derived = { ok: true }
  if (recipeId) {
    derived = await db.collection('recipes').doc(recipeId)
      .update({ data: { cookCount: _.inc(1), lastCookedAt: date } })
      .then(() => ({ ok: true }))
      .catch(e => ({ ok: false, message: e.message }))
  }
  return { logId: _id, derived }
}

// ---------- 删除 ----------
async function removeLog(db, _, logId, openid) {
  if (!logId) return { errCode: 'BAD_LOG', message: '缺少 logId' }

  // 先读记录，确认归属并拿 recipeId
  const { data: log } = await db.collection('logs').doc(logId).get()
  if (!log || log._openid !== openid) {
    return { errCode: 'NOT_FOUND', message: '记录不存在或无权删除' }
  }

  // 1. 派生计数先减（顺序依据技术方案 §2.5）
  let derived = { ok: true }
  if (log.recipeId) {
    await db.collection('recipes').doc(log.recipeId)
      .update({ data: { cookCount: _.inc(-1) } })
      .catch(() => {})
  }

  // 2. 删事实
  await db.collection('logs').doc(logId).remove()

  // 3. 重算 lastCookedAt：还有记录 → 取最近一条；没有了 → 置 null
  if (log.recipeId) {
    const { data: rest } = await db.collection('logs')
      .where({ _openid: openid, recipeId: log.recipeId })
      .orderBy('date', 'desc')
      .limit(1)
      .get()
    const next = rest.length ? rest[0].date : null
    await db.collection('recipes').doc(log.recipeId)
      .update({ data: { lastCookedAt: next } })
      .catch(e => { derived = { ok: false, message: e.message } })
  }

  return { removed: logId, derived, photos: log.photos || [] }
  // 注意：photos 由调用方（前端）拿到后走 wx.cloud.deleteFile 删除云存储文件
}
