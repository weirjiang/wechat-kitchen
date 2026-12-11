// 菜谱详情：顶部「做过 N 次 · 上次 X 天前」+ 材料/步骤/来源 + 底部历史记录缩略
const store = require('../../utils/db')
const dateUtil = require('../../utils/date')
const imageUtil = require('../../utils/image')

Page({
  data: {
    id: '',
    r: null,
    lastText: '',
    logs: [],
    loading: true,
  },

  onLoad(options) {
    this.setData({ id: options.id })
  },

  onShow() {
    // 编辑页返回后刷新
    this.fetch()
  },

  async fetch() {
    this.setData({ loading: true })
    try {
      const { data: r } = await store.recipes.doc(this.data.id).get()
      // 历史记录：该菜谱的下厨记录，倒序（20 条足够）
      const { data: logs } = await store.logs
        .where({ recipeId: this.data.id })
        .orderBy('date', 'desc')
        .limit(20)
        .get()

      this.setData({
        r,
        logs: logs.map(l => ({ ...l, dateText: dateUtil.dateKey(l.date) })),
        lastText: dateUtil.lastCookedText(r.lastCookedAt),
      })
    } catch (e) {
      wx.showToast({ title: '菜谱不存在', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 800)
    } finally {
      this.setData({ loading: false })
    }
  },

  onEdit() {
    wx.navigateTo({ url: `/pages/recipe-edit/recipe-edit?id=${this.data.id}` })
  },

  // 从菜谱详情直接记一笔今天做了它
  onCookedToday() {
    const r = this.data.r
    wx.navigateTo({
      url: `/pages/log-detail/log-detail?new=1&title=${encodeURIComponent(r.title)}&recipeId=${r._id}`,
    })
  },

  onDelete() {
    const r = this.data.r
    wx.showModal({
      title: '删除菜谱',
      content: `「${r.title}」会被删除，历史记录保留（菜名已冗余存储）。`,
      confirmColor: '#c0392b',
      success: async ({ confirm }) => {
        if (!confirm) return
        await store.recipes.doc(r._id).remove()
        if (r.coverImage) imageUtil.deleteFiles([r.coverImage])
        wx.showToast({ title: '已删除' })
        setTimeout(() => wx.navigateBack(), 600)
      },
    })
  },

  onOpenLog(e) {
    wx.navigateTo({ url: `/pages/log-detail/log-detail?id=${e.currentTarget.dataset.id}` })
  },
})
