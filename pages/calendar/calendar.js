// Tab3 日历：真月历格子，有记录的日子有缩略图；点格子看/写当天记录
// 数据：按月区间拉取 logs（客户端分页循环，客户端单次 get 上限 20）
const store = require('../../utils/db')
const dateUtil = require('../../utils/date')

const now = new Date()

Page({
  data: {
    year: now.getFullYear(),
    month: now.getMonth(), // 0-11
    monthLogs: [],
    dayLogs: [],     // 选中当天的记录
    selectedKey: '',
    showAdd: false,  // 快速记一笔弹层
    addDate: '',     // 弹层对应的日期 key
    form: { title: '', note: '', rating: 0, photos: [] },
    saving: false,
  },

  onShow() {
    this.loadMonth()
  },

  async loadMonth() {
    const { year, month } = this.data
    const { start, end } = dateUtil.monthRange(year, month)
    const logs = []
    // 客户端单次上限 20，循环分页
    let skip = 0
    while (true) {
      const { data } = await store.logs
        .where(store._.and([
          { date: store._.gte(start) },
          { date: store._.lt(end) },
        ]))
        .orderBy('date', 'desc')
        .skip(skip)
        .limit(20)
        .get()
      logs.push(...data)
      if (data.length < 20 || logs.length >= 200) break
      skip += 20
    }
    this.setData({ monthLogs: logs })
    // 重新选中已选日期（刷新当天列表）
    if (this.data.selectedKey) this.selectDay(this.data.selectedKey)
  },

  onSelectDay(e) {
    const { dateKey, logs } = e.detail
    if (logs && logs.length) {
      // 当天有记录 → 直接把当天记录列表展示在下方（多条依次点进详情）
      this.setData({ selectedKey: dateKey, dayLogs: logs.map(l => ({ ...l, dateText: dateKey })) })
    } else {
      // 无记录 → 弹出快速记一笔（当天）
      this.setData({ selectedKey: dateKey, showAdd: true, addDate: dateKey, form: { title: '', note: '', rating: 0, photos: [] } })
    }
  },

  onPrevMonth() {
    const { year, month } = dateUtil.shiftMonth(this.data.year, this.data.month, -1)
    this.setData({ year, month, selectedKey: '', dayLogs: [] })
    this.loadMonth()
  },

  onNextMonth() {
    const { year, month } = dateUtil.shiftMonth(this.data.year, this.data.month, 1)
    this.setData({ year, month, selectedKey: '', dayLogs: [] })
    this.loadMonth()
  },

  // ---------- 快速记一笔 ----------
  onFormTitle(e) { this.setData({ 'form.title': e.detail.value }) },
  onFormNote(e) { this.setData({ 'form.note': e.detail.value }) },
  onFormRate(e) { this.setData({ 'form.rating': e.detail.index + 1 }) },
  onFormPhotos(e) { this.setData({ 'form.photos': e.detail.value }) },

  async onQuickSave() {
    const { form, addDate, saving } = this.data
    if (this.data.saving) return
    if (!form.title.trim()) {
      wx.showToast({ title: '菜名必填', icon: 'none' })
      return
    }
    this.setData({ saving: true })
    try {
      await store.call('logWrite', {
        action: 'add',
        log: { date: addDate, title: form.title.trim(), recipeId: null, photos: form.photos, note: form.note.trim(), rating: form.rating },
      })
      wx.showToast({ title: '记好了' })
      this.setData({ showAdd: false })
      this.loadMonth()
    } catch (e) {
      wx.showToast({ title: '保存失败', icon: 'none' })
    } finally {
      this.setData({ saving: false })
    }
  },

  onCloseAdd() { this.setData({ showAdd: false }) },

  onOpenLog(e) {
    wx.navigateTo({ url: `/pages/log-detail/log-detail?id=${e.currentTarget.dataset.id}` })
  },

  onGoAddRecipe() {
    wx.navigateTo({ url: '/pages/recipe-edit/recipe-edit' })
  },
})
