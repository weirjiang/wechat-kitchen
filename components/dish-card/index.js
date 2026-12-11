// 抽牌结果卡片：菜名 + 分类/耗时标签 + 做过 N 次 · 上次 X 天前
Component({
  properties: {
    dish: { type: Object, value: null },
    lastText: { type: String, value: '' },
  },
  methods: {
    onTap() {
      if (this.data.dish && this.data.dish._id) {
        wx.navigateTo({ url: `/pages/recipe-detail/recipe-detail?id=${this.data.dish._id}` })
      }
    },
  },
})
