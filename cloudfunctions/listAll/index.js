// listAll — 分页取全量（客户端 get() 上限 20，云函数端上限按 100 写，宁可多一轮）
// event: { collection: 'recipes'|'logs'|'ideas', where?: {}, orderBy?: [field, dir] }
// 返回: { list: [...] }

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// 白名单：防止代理任意集合
const ALLOWED = ['recipes', 'logs', 'ideas']
const PAGE = 100 // 官方文档 100/1000 自相矛盾，按 100 写

exports.main = async (event) => {
  const { collection, where = {}, orderBy } = event
  if (!ALLOWED.includes(collection)) {
    return { errCode: 'BAD_COLLECTION', message: `collection ${collection} not allowed` }
  }

  const db = cloud.database()
  const coll = db.collection(collection)

  const { total } = await coll.where(where).count()
  const pages = Math.max(1, Math.ceil(total / PAGE))

  let query = coll.where(where)
  if (orderBy && orderBy.length === 2) {
    query = query.orderBy(orderBy[0], orderBy[1] === 'desc' ? 'desc' : 'asc')
  }
  const first = await query.limit(PAGE).get()
  const list = [...first.data]

  if (pages > 1) {
    // 后续页不带 orderBy（首查已定序，skip 分页足够；量级 <300 条无性能压力）
    const rest = await Promise.all(
      Array.from({ length: pages - 1 }, (_, i) =>
        coll.where(where).skip((i + 1) * PAGE).limit(PAGE).get()
      )
    )
    for (const r of rest) list.push(...r.data)
  }

  return { list, total }
}
