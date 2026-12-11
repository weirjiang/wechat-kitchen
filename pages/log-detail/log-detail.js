// 记录详情：3 张图 + 心得 + 评分 + 关联菜谱跳转；支持两种模式：
//   ?id=xxx        查看已有记录
//   ?new=1&title=&recipeId=   从菜谱详情「今天做了它」直接新建关联记录
const store = require('../../utils/db')
const dateUtil = require('../../utils/date')
const imageUtil = require('../../utils/image')

Page({
  data: {
    id: '',
    isNew: false,
    log: null,       // 查看态
    // 新建态
    title: '',
    recipeId: '',
    dateText: '',
    note: '',
    rating: 0,
    photos: [],
    linkedRecipe: null,
    saving: false,
  },

  onLoad(options) {
    if (options.new) {
      wx.setNavigationBarTitle({ title: '记一笔' })
      const date = new Date()
      this.setData({
        isNew: true,
        title: decodeURIComponent(options.title || ''),
        recipeId: options.recipeId || '',
        dateText: dateUtil.dateKey(date),
      })
    } else if (options.id) {
      wx.setNavigationBarTitle({ title: '记录详情' })
      this.setData({ id: options.id })
      this.load(options.id)
    }
  },

  async load(id) {
    try {
      const { data: log } = await store.logs.doc(id).get()
      let linkedRecipe = null
      if (log.recipeId) {
        try {
          const r = await store.recipes.doc(log.recipeId).get()
          linkedRecipe = r.data
        } catch (e) { /* 菜谱可能已删，title 冗余兜底 */ }
      }
      this.setData({
        log: { ...log, dateText: dateUtil.dateKey(log.date) },
        linkedRecipe,
      })
    } catch (e) {
      wx.showToast({ title: '记录不存在', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 800)
    }
  },

  onNote(e) { this.setData({ note: e.detail.value }) },
  onRate(e) { this.setData({ rating: e.detail }) },
  onPhotos(e) { this.setData({ photos: e.detail.value }) },

  async onSave() {
    if (this.data.saving) return
    if (!this.data.title.trim()) {
      wx.showToast({ title: '菜名必填', icon: 'none' })
      return
    }
    this.setData({ saving: true })
    try {
      await store.call('logWrite', {
        action: 'add',
        log: {
          date: new Date(),
          title: this.data.title.trim(),
          recipeId: this.data.recipeId || null,
          photos: this.data.photos,
          note: this.data.note.trim(),
          rating: this.data.rating || null,
        },
      })
      wx.setStorageSync('kitchen_has_recipe', true)
      wx.showToast({ title: '记好了' })
      setTimeout(() => wx.navigateBack(), 600)
    } catch (e) {
      wx.showToast({ title: '保存失败', icon: 'none' })
    } finally {
      this.setData({ saving: false })
    }
  },

  onDelete() {
    wx.showModal({
      title: '删除记录',
      content: '这条下厨记录和它的照片会被删除，不可恢复。',
      confirmColor: '#c0392b',
      success: async ({ confirm }) => {
        if (!confirm) return
        const res = await store.call('logWrite', { action: 'remove', logId: this.data.id })
        if (res && res.photos) imageUtil.deleteFiles(res.photos)
        wx.showToast({ title: '已删除' })
        setTimeout(() => wx.navigateBack(), 600)
      },
    })
  },

  onOpenRecipe() {
    const r = this.data.linkedRecipe
    if (r) wx.navigateTo({ url: `/pages/recipe-detail/recipe-detail?id=${r._id}` })
  },

  onPreview(e) {
    const { current } = e.currentTarget.dataset
    wx.previewImage({ urls: this.data.log.photos, current })
  },
})
