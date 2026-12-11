// 图片选择器：选图 → 压缩 → 上传 → 回显 fileID（包 utils/image.js 的管道）
// 最多 max 张；删除即删云存储文件（这是唯一会长期漏钱的地方）
const imageUtil = require('../../utils/image')

Component({
  properties: {
    value: {
      type: Array,
      value: [],
      observer(list) {
        if (this._syncing) return
        this.setData({ fileIds: list || [] })
      },
    },
    max: { type: Number, value: 3 },
  },

  data: {
    fileIds: [],
    uploading: false,
  },

  methods: {
    async onAdd() {
      if (this.data.uploading) return
      const remain = this.data.max - this.data.fileIds.length
      if (remain <= 0) {
        wx.showToast({ title: `最多 ${this.data.max} 张`, icon: 'none' })
        return
      }
      this.setData({ uploading: true })
      wx.showLoading({ title: '处理图片…' })
      try {
        const newIds = await imageUtil.pickAndUpload(remain)
        const fileIds = [...this.data.fileIds, ...newIds]
        this._syncing = true
        this.setData({ fileIds })
        wx.nextTick(() => { this._syncing = false })
        this.triggerEvent('change', { value: fileIds })
      } catch (e) {
        if (!(e && /cancel/i.test(e.errMsg || ''))) {
          wx.showToast({ title: '上传失败，重试一下', icon: 'none' })
        }
      } finally {
        wx.hideLoading()
        this.setData({ uploading: false })
      }
    },

    onRemove(e) {
      const { index } = e.currentTarget.dataset
      const fileIds = [...this.data.fileIds]
      const [removed] = fileIds.splice(index, 1)
      // 立即删云存储，不攒孤儿文件
      if (removed && /^cloud:\/\//.test(removed)) imageUtil.deleteFiles([removed])
      this._syncing = true
      this.setData({ fileIds })
      wx.nextTick(() => { this._syncing = false })
      this.triggerEvent('change', { value: fileIds })
    },

    onPreview(e) {
      const { index } = e.currentTarget.dataset
      wx.previewImage({ urls: this.data.fileIds, current: this.data.fileIds[index] })
    },
  },
})
