// 今天吃什么 —— Tab1 默认首页（需求文档风险 1 的对策：唯一每天都有用的入口必须在首页）
// 加载策略（技术方案 §5.5）：先渲染上次缓存的 3 道候选，后台静默刷新
const store = require('../../utils/db')
const dateUtil = require('../../utils/date')

const CACHE_KEY = 'today_picks'

Page({
  data: {
    picks: [],       // [{...recipe, lastText}]
    loading: false,
    ready: false,
    hasAnyRecipe: true,
  },

  onLoad() {
    // 1. 先渲染缓存（冷启动不等云函数，转圈 1-2 秒是致命的）
    const cached = wx.getStorageSync(CACHE_KEY)
    if (cached && cached.length) {
      this.setData({ picks: cached, ready: true })
    }
    // 2. 后台静默刷新
    this.refresh(false)
  },

  onShow() {
    // 从菜谱页回来可能有新菜，静默刷新一次（不打断用户）
    if (this._cameBack) this.refresh(false)
  },

  onHide() { this._cameBack = true },

  // 抽牌。force=true 表示用户点了「再摇一次」
  async refresh(force) {
    if (this.data.loading && !force) return
    this.setData({ loading: true })
    try {
      const res = await store.call('pickDishes', {})
      const picks = (res.picks || []).map(r => ({
        ...r,
        lastText: dateUtil.lastCookedText(r.lastCookedAt),
      }))
      this.setData({
        picks,
        ready: true,
        hasAnyRecipe: picks.length > 0 || !!wx.getStorageSync('kitchen_has_recipe'),
      })
      if (picks.length) wx.setStorageSync(CACHE_KEY, picks)
    } catch (e) {
      // 云函数失败但缓存还在 → 保留缓存继续可用
      if (!this.data.picks.length) {
        wx.showToast({ title: '抽牌失败，检查云开发环境', icon: 'none' })
      }
    } finally {
      this.setData({ loading: false })
    }
  },

  onReroll() { this.refresh(true) },

  onSeeAll() {
    wx.switchTab({ url: '/pages/recipes/recipes' })
  },

  onGoAdd() {
    wx.navigateTo({ url: '/pages/recipe-edit/recipe-edit' })
  },
})
