// 自写数据月历（Vant 的 van-calendar 是日期选择器，做不了数据月历）
// 纯渲染组件：输入 year/month/logs，输出 7 列网格；点击格子抛 selectday
// 月份切换由页面处理，本组件只负责 buildGrid + 分桶渲染
const dateUtil = require('../../utils/date')

Component({
  properties: {
    year: { type: Number, value: 2026 },
    month: { type: Number, value: 0 }, // 0-11
    // 当月记录：[{ date, photos, title, _id }]
    logs: { type: Array, value: [] },
  },

  data: {
    cells: [],
    todayK: '',
  },

  observers: {
    'year, month, logs'() {
      this.rebuild()
    },
  },

  lifetimes: {
    attached() {
      this.setData({ todayK: dateUtil.todayKey() })
      this.rebuild()
    },
  },

  methods: {
    rebuild() {
      const { year, month, logs } = this.data
      const first = new Date(year, month, 1)
      const daysInMonth = new Date(year, month + 1, 0).getDate()
      const leadingBlanks = first.getDay() // 0=周日

      // 按 yyyy-mm-dd 分桶，避免每格查一次
      const bucket = {}
      for (const log of logs || []) {
        if (!log.date) continue
        const k = dateUtil.dateKey(log.date)
        ;(bucket[k] = bucket[k] || []).push(log)
      }

      const cells = []
      for (let i = 0; i < leadingBlanks; i++) cells.push({ blank: true })
      for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(year, month, d)
        const k = dateUtil.dateKey(date)
        cells.push({ day: d, key: k, logs: bucket[k] || [], cover: (bucket[k] || [])[0]?.photos?.[0] || '' })
      }
      while (cells.length % 7) cells.push({ blank: true })

      this.setData({ cells })
    },

    onCellTap(e) {
      const { key } = e.currentTarget.dataset
      if (!key) return
      const dayLogs = this.data.cells.find(c => c.key === key)?.logs || []
      this.triggerEvent('selectday', { dateKey: key, logs: dayLogs })
    },
  },
})
