// Tab2 菜谱：列表 + 搜索（菜名 + 材料名，模糊）+ 分类/耗时筛选
// 搜索结果不追求全量（客户端 limit 20），靠关键词收窄；输入防抖 300ms
const store = require('../../utils/db')
const dateUtil = require('../../utils/date')

const app = getApp()
let debounceTimer = null

Page({
  data: {
    keyword: '',
    catFilter: '',   // ''=全部
    durFilter: '',
    categories: app.globalData.categories,
    durations: app.globalData.durations,
    list: [],        // 展示用：[{...r, lastText}]
    loading: false,
    searched: false,
  },

  onShow() {
    // 新建/编辑返回后刷新
    this.fetch()
  },

  onKeyword(e) {
    this.setData({ keyword: e.detail })
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => this.fetch(), 300)
  },

  onCatFilter(e) {
    const v = e.currentTarget.dataset.v
    this.setData({ catFilter: this.data.catFilter === v ? '' : v })
    this.fetch()
  },

  onDurFilter(e) {
    const v = e.currentTarget.dataset.v
    this.setData({ durFilter: this.data.durFilter === v ? '' : v })
    this.fetch()
  },

  buildWhere() {
    const { keyword, catFilter, durFilter } = this.data
    const _ = store._
    const cond = []
    if (catFilter) cond.push({ category: catFilter })
    if (durFilter) cond.push({ duration: durFilter })
    if (keyword.trim()) {
      const re = store.db.RegExp({ regexp: keyword.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), options: 'i' })
      cond.push(store._.or([{ title: re }, { 'materials.name': re }]))
    }
    if (!cond.length) return {}
    if (cond.length === 1) return cond[0]
    return _.and(cond)
  },

  async fetch() {
    this.setData({ loading: true })
    try {
      // 客户端单次 get 上限 20，搜索不追求全量
      const { data } = await store.recipes
        .where(this.buildWhere())
        .orderBy('updatedAt', 'desc')
        .limit(20)
        .get()
      this.setData({
        list: data.map(r => ({ ...r, lastText: dateUtil.lastCookedText(r.lastCookedAt) })),
        searched: true,
      })
    } finally {
      this.setData({ loading: false })
    }
  },

  onDetail(e) {
    wx.navigateTo({ url: `/pages/recipe-detail/recipe-detail?id=${e.currentTarget.dataset.id}` })
  },

  onAdd() {
    wx.navigateTo({ url: '/pages/recipe-edit/recipe-edit' })
  },
})
