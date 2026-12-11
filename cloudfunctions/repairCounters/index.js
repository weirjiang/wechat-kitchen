// repairCounters — 运维重算：遍历所有 recipes，用 logs 聚合重算 cookCount / lastCookedAt
// 幂等，随时可手动跑（控制台测试触发）。不做成 UI。
// 这是"数据资产"的保险丝：派生字段宁可偏差（可重算），不可记录丢失（不可恢复）

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async () => {
  const db = cloud.database()
  const _ = db.command
  const openid = cloud.getWXContext().OPENID

  // 只修自己的数据（单人自用；若换绑定者跑一次即同步）
  const { data: recipes } = await db.collection('recipes')
    .where(openid ? { _openid: openid } : {})
    .limit(1000)
    .get()

  const results = []
  for (const r of recipes) {
    // 聚合该菜谱的全部记录：取 count + 最近一条 date
    const { total } = await db.collection('logs')
      .where({ _openid: r._openid, recipeId: r._id })
      .count()
    const { data: latest } = await db.collection('logs')
      .where({ _openid: r._openid, recipeId: r._id })
      .orderBy('date', 'desc')
      .limit(1)
      .get()

    const correctCount = total
    const correctLast = latest.length ? latest[0].date : null

    const drift = r.cookCount !== correctCount ||
      ((r.lastCookedAt && correctLast) ?
        new Date(r.lastCookedAt).getTime() !== new Date(correctLast).getTime() :
        !!r.lastCookedAt !== !!correctLast)

    if (drift) {
      await db.collection('recipes').doc(r._id)
        .update({ data: { cookCount: correctCount, lastCookedAt: correctLast } })
      results.push({ id: r._id, title: r.title, fixed: true, cookCount: correctCount })
    } else {
      results.push({ id: r._id, title: r.title, fixed: false })
    }
  }

  return {
    checked: recipes.length,
    fixed: results.filter(x => x.fixed).length,
    detail: results,
  }
}
