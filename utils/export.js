// 数据导出：JSON（全量可复原）+ Markdown（Obsidian 双链，直接落库）
// 设计要点：导出不在云函数里拼大文本，客户端调 listAll 取全量后自己拼
// shareFileMessage 必须由用户点击手势触发，整条链路必须同步在点击回调内完成

const store = require('./db')
const dateUtil = require('./date')

// ---------- JSON ----------
function buildJson(recipes, logs) {
  return JSON.stringify({
    exportedAt: new Date().toISOString(),
    version: 1,
    recipes,
    logs,
  }, null, 2)
}

// ---------- Markdown ----------
function stars(rating) {
  if (!rating) return ''
  return '⭐️'.repeat(rating)
}

function recipeToMd(r) {
  const lines = []
  lines.push(`#### ${r.title}`)
  lines.push(`${r.cookCount || 0} 次下厨 · 上次 ${r.lastCookedAt ? dateUtil.dateKey(r.lastCookedAt) : '从未'}`)
  lines.push('')
  if (r.materials && r.materials.length) {
    lines.push('**材料**')
    for (const m of r.materials) {
      lines.push(`- ${m.name}${m.amount ? ' ' + m.amount : ''}`)
    }
    lines.push('')
  }
  if (r.steps && r.steps.length) {
    lines.push('**步骤**')
    r.steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`))
    lines.push('')
  }
  if (r.source) lines.push(`来源：${r.source}`)
  return lines.join('\n')
}

function logToMd(log, recipeMap) {
  const lines = []
  lines.push(`### ${dateUtil.dateKey(log.date)} · ${log.title}`)
  if (log.rating) lines.push(stars(log.rating))
  if (log.note) lines.push(log.note)
  if (log.recipeId && recipeMap[log.recipeId]) {
    lines.push(`> 关联菜谱：[[${recipeMap[log.recipeId].title}]]`)
  }
  return lines.join('\n')
}

function buildMarkdown(recipes, logs) {
  const recipeMap = {}
  for (const r of recipes) recipeMap[r._id] = r

  const sortedLogs = [...logs].sort((a, b) =>
    new Date(b.date).getTime() - new Date(a.date).getTime())

  // 菜谱按分类归组，保持 §6 既定枚举顺序
  const order = ['荤', '素', '汤', '主食', '凉菜']
  const grouped = {}
  for (const r of recipes) {
    const c = r.category || '未分类'
    ;(grouped[c] = grouped[c] || []).push(r)
  }

  const out = []
  out.push(`# 我家的厨房 · ${dateUtil.todayKey()} 导出`)
  out.push('')
  out.push('## 下厨日志')
  out.push('')
  for (const log of sortedLogs) {
    out.push(logToMd(log, recipeMap))
    out.push('')
  }
  out.push('## 菜谱')
  out.push('')
  for (const c of order.concat(Object.keys(grouped).filter(k => !order.includes(k)))) {
    if (!grouped[c] || !grouped[c].length) continue
    out.push(`### ${c}`)
    out.push('')
    for (const r of grouped[c]) {
      out.push(recipeToMd(r))
      out.push('')
    }
  }
  return out.join('\n')
}

// ---------- 导出主流程（必须在按钮点击回调里调用） ----------
async function exportAll() {
  // 1. 全量数据（走 listAll 云函数分页）
  const [recipesRes, logsRes] = await Promise.all([
    store.call('listAll', { collection: 'recipes' }),
    store.call('listAll', { collection: 'logs' }),
  ])
  const recipes = recipesRes.list || []
  const logs = logsRes.list || []

  if (!recipes.length && !logs.length) {
    wx.showToast({ title: '还没有数据', icon: 'none' })
    return
  }

  const jsonStr = buildJson(recipes, logs)
  const mdStr = buildMarkdown(recipes, logs)
  const stamp = dateUtil.todayKey()
  const fsm = wx.getFileSystemManager()

  // 2. JSON 写盘（完整可复原，用于未来迁移）
  const jsonPath = `${wx.env.USER_DATA_PATH}/kitchen-${stamp}.json`
  fsm.writeFileSync(jsonPath, jsonStr, 'utf8')

  // 3. Markdown 分享出去（用户手势内调用才合法）
  const mdPath = `${wx.env.USER_DATA_PATH}/kitchen-${stamp}.md`
  fsm.writeFileSync(mdPath, mdStr, 'utf8')

  try {
    await wx.shareFileMessage({ filePath: mdPath, fileName: `厨房日志-${stamp}.md` })
  } catch (e) {
    // 用户取消分享或接口不可用 → 兜底复制 Markdown 到剪贴板
    if (e && e.errMsg && /cancel/.test(e.errMsg)) return
    await wx.setClipboardData({ data: mdStr })
  }
}

module.exports = { buildJson, buildMarkdown, exportAll }
