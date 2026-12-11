// 日期工具：月历分桶、抽牌权重共用

const DAY_MS = 86400000

// 任意输入 → 当天零点的 Date（本地时区）
function startOfDay(d) {
  const t = d instanceof Date ? d : new Date(d)
  return new Date(t.getFullYear(), t.getMonth(), t.getDate())
}

// 月历分桶用的 key：yyyy-mm-dd
function dateKey(d) {
  const t = startOfDay(d)
  const m = String(t.getMonth() + 1).padStart(2, '0')
  const day = String(t.getDate()).padStart(2, '0')
  return `${t.getFullYear()}-${m}-${day}`
}

// 今天日期 key
function todayKey() {
  return dateKey(new Date())
}

// 距今天多少天（传 Date 或毫秒数）；未来日期为负
function daysSince(d) {
  return Math.floor((Date.now() - startOfDay(d).getTime()) / DAY_MS)
}

// month: 0-11；返回该月 [月初零点, 下月初零点) 用于 where date 区间查询
function monthRange(year, month) {
  return {
    start: new Date(year, month, 1),
    end: new Date(year, month + 1, 1),
  }
}

// 上/下一个月的 {year, month(0-11)}，delta 为 -1 或 1
function shiftMonth(year, month, delta) {
  const d = new Date(year, month + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() }
}

// 「上次 X 天前」文案
function lastCookedText(lastCookedAt) {
  if (!lastCookedAt) return '从未做过'
  const n = daysSince(lastCookedAt)
  if (n <= 0) return '今天做过'
  if (n === 1) return '昨天做过'
  return `${n} 天前做过`
}

module.exports = { DAY_MS, startOfDay, dateKey, todayKey, daysSince, monthRange, shiftMonth, lastCookedText }
