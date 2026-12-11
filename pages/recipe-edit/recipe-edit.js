// 新建 / 编辑菜谱。材料一行一条、步骤一步一条、来源可粘贴链接
const store = require('../../utils/db')
const app = getApp()

Page({
  data: {
    id: '',          // 有 id = 编辑
    title: '',
    source: '',
    category: '',
    duration: '',
    categories: app.globalData.categories,
    durations: app.globalData.durations,
    coverImage: '',
    saving: false,
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ id: options.id })
      this.load(options.id)
    }
  },

  async load(id) {
    const { data: r } = await store.recipes.doc(id).get()
    this.setData({
      title: r.title,
      source: r.source || '',
      category: r.category || '',
      duration: r.duration || '',
      coverImage: r.coverImage || '',
    })
    // 回填行编辑器（在渲染完成后）
    wx.nextTick(() => {
      const matEditor = this.selectComponent('#matEditor')
      const stepEditor = this.selectComponent('#stepEditor')
      if (matEditor) matEditor.setData({ lines: (r.materials || []).map(m => m.amount ? `${m.name} ${m.amount}` : m.name) })
      if (stepEditor) stepEditor.setData({ lines: [...(r.steps || []), ''] })
    })
  },

  onTitle(e) { this.setData({ title: e.detail.value }) },
  onSource(e) { this.setData({ source: e.detail.value }) },

  onPickCat(e) {
    const i = Number(e.detail.value)
    this.setData({ category: i >= 0 ? this.data.categories[i] : '' })
  },
  onPickDur(e) {
    const i = Number(e.detail.value)
    this.setData({ duration: i >= 0 ? this.data.durations[i] : '' })
  },

  onCoverChange(e) {
    this.setData({ coverImage: e.detail.value[0] || '' })
  },

  async onSave() {
    const { id, title, source, category, duration, coverImage } = this.data
    if (!title.trim()) {
      wx.showToast({ title: '菜名必填', icon: 'none' })
      return
    }
    const matEditor = this.selectComponent('#matEditor')
    const stepEditor = this.selectComponent('#stepEditor')
    const materials = matEditor ? matEditor.getMaterials() : []
    const steps = stepEditor ? stepEditor.getLines() : []

    if (this.data.saving) return
    this.setData({ saving: true })
    wx.showLoading({ title: '保存中…' })
    try {
      const doc = {
        title: title.trim(),
        materials,
        steps,
        source: source.trim(),
        category: category || '',
        duration: duration || '',
        coverImage,
        updatedAt: new Date(),
      }
      if (id) {
        await store.recipes.doc(id).update({ data: doc })
        wx.showToast({ title: '已保存' })
        setTimeout(() => wx.navigateBack(), 600)
      } else {
        const { _id } = await store.recipes.add({ data: { ...doc, cookCount: 0, lastCookedAt: null, createdAt: new Date() } })
        // 抽牌页缓存可能已过期
        wx.setStorageSync('kitchen_has_recipe', true)
        wx.showToast({ title: '已添加' })
        setTimeout(() => {
          wx.redirectTo({ url: `/pages/recipe-detail/recipe-detail?id=${_id}` })
        }, 600)
      }
    } catch (e) {
      wx.showToast({ title: '保存失败：' + (e.errMsg || e.message || ''), icon: 'none' })
    } finally {
      wx.hideLoading()
      this.setData({ saving: false })
    }
  },
})
