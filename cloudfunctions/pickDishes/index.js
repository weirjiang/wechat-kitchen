// pickDishes — 「今天吃什么」抽 3 道
// 算法：候选池 = 有分类的 → 排除最近 3 天做过的 → 固定混 1 道从未做过的 →
//       其余按「距上次天数」加权无放回抽样（封顶 90）→ 不足 3 道走兜底
// 返回不足 3 道是合法结果，前端必须能渲染 1~3 道

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const MIN_GAP_DAYS = 3
const WEIGHT_CAP_DAYS = 90

function daysSince(t) {
  if (!t) return Infinity
  return (Date.now() - new Date(t).getTime()) / 86400000
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

// 加权无放回抽样：weight 越大越容易被抽中；抽中后从池中移除
function weightedPickWithoutReplacement(pool, weightFn) {
  let total = 0
  for (const r of pool) total += weightFn(r)
  let x = Math.random() * total
  for (let i = 0; i < pool.length; i++) {
    x -= weightFn(pool[i])
    if (x <= 0) return pool.splice(i, 1)[0]
  }
  return pool.pop()
}

exports.main = async () => {
  const db = cloud.database()
  const openid = cloud.getWXContext().OPENID

  // 候选池：只取自己的 + 有分类的（半成品不参与抽牌）
  const { data: recipes } = await db.collection('recipes')
    .where({ _openid: openid })
    .limit(1000) // 量级 <300，一次拉全
    .get()

  const pool = recipes.filter(r => r.category)
  const poolAll = pool.filter(r => daysSince(r.lastCookedAt) >= MIN_GAP_DAYS)

  const never = poolAll.filter(r => !r.cookCount)
  const done = poolAll.filter(r => r.cookCount)

  const picks = []

  // 固定混入 1 道"从未做过"的（首次下厨没有历史，则纯随机）
  if (never.length) picks.push(pickRandom(never))

  // 其余按「距上次天数」加权，越久没做权重越高
  const weight = r => Math.min(daysSince(r.lastCookedAt), WEIGHT_CAP_DAYS)
  while (picks.length < 3 && done.length) {
    picks.push(weightedPickWithoutReplacement(done, weight))
  }

  // 兜底：优先补被 3 天间隔过滤掉的最近菜谱，再补无分类菜谱
  if (picks.length < 3) {
    const used = new Set(picks.map(r => r._id))
    const fallback = recipes.filter(r => !used.has(r._id))
    while (picks.length < 3 && fallback.length) {
      const i = Math.floor(Math.random() * fallback.length)
      picks.push(fallback.splice(i, 1)[0])
    }
  }

  // 全空时返回空数组——前端显示空态引导
  return { picks }
}
