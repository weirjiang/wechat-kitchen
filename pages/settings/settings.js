// 设置：数据导出（JSON+MD）、重算计数（repairCounters 入口）、关于
// 导出必须在用户点击手势内走完整链路（shareFileMessage 的硬约束）
const exportUtil = require('../../utils/export')
const store = require('../../utils/db')

Page({
  data: {
    exporting: false,
    repairing: false,
    counts: null,
  },

  // 一键导出：listAll 全量 → 客户端拼 JSON + Markdown → 写盘 → 分享（剪贴板兜底）
  async onExport() {
    if (this.data.exporting) return
    this.setData({ exporting: true })
    wx.showLoading({ title: '生成导出…' })
    try {
      await exportUtil.exportAll()
    } catch (e) {
      wx.showToast({ title: '导出失败，重试一下', icon: 'none' })
    } finally {
      wx.hideLoading()
      this.setData({ exporting: false })
    }
  },

  // 手动触发 repairCounters（幂等），把派生字段对齐到真实数据
  async onRepair() {
    if (this.data.repairing) return
    this.setData({ repairing: true })
    try {
      const res = await store.call('repairCounters', {})
      if (res && typeof res.checked === 'number') {
        this.setData({ counts: res })
        wx.showModal({
          title: '重算完成',
          content: `检查 ${res.checked} 道菜谱，修正 ${res.fixed} 处计数偏差。`,
          showCancel: false,
        })
      } else {
        wx.showToast({ title: '重算失败', icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: '重算失败：云函数未部署？', icon: 'none' })
    } finally {
      this.setData({ repairing: false })
    }
  },

  onAbout() {
    wx.showModal({
      title: '叫我厨',
      content: '记录我做过什么菜。数据存在微信云开发，可通过导出随时带走（JSON 完整复原 / Markdown 直接进 Obsidian）。',
      showCancel: false,
    })
  },
})
