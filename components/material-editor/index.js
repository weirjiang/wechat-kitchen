// 材料行编辑器：一行一个输入框，回车追加下一行，每行右侧删除
// 存储契约见技术方案 §2.4：{ name, amount }，amount 自由文本可留空
// 行格式约定：「鸡蛋 2个」→ 按第一个空格拆分；「盐」→ name=盐, amount=''

Component({
  properties: {
    // 编辑态回填：[{ name, amount }]
    materials: {
      type: Array,
      value: [],
      observer(list) {
        if (this._restoring) return
        this._restoring = true
        this.setData({
          lines: (list || []).map(m => (m.amount ? `${m.name} ${m.amount}` : m.name)),
        })
        wx.nextTick(() => { this._restoring = false })
      },
    },
    placeholder: { type: String, value: '食材 用量（可选），如：鸡蛋 2个' },
    // plain=true 时是纯文本行编辑器（步骤用），不按空格拆 name/amount
    plain: { type: Boolean, value: false },
  },

  data: {
    lines: [''],
  },

  methods: {
    onInput(e) {
      const { index } = e.currentTarget.dataset
      this.setData({ [`lines[${index}]`]: e.detail.value })
    },

    onConfirm(e) {
      const { index } = e.currentTarget.dataset
      const lines = this.data.lines
      // 只有当前行有内容才追加空行；空行回车不追加
      if ((lines[index] || '').trim() && index === lines.length - 1) {
        this.setData({ lines: [...lines, ''] })
      }
    },

    onRemove(e) {
      const { index } = e.currentTarget.dataset
      const lines = [...this.data.lines]
      lines.splice(index, 1)
      this.setData({ lines: lines.length ? lines : [''] })
    },

    // 供父页面 selectComponent 拉取结构化结果
    getMaterials() {
      const out = []
      for (const raw of this.data.lines) {
        const line = (raw || '').trim()
        if (!line) continue
        const i = line.indexOf(' ')
        if (i === -1) {
          out.push({ name: line, amount: '' })
        } else {
          out.push({ name: line.slice(0, i), amount: line.slice(i + 1).trim() })
        }
      }
      return out
    },

    // plain 模式：拉取纯文本行（步骤一步一条）
    getLines() {
      return this.data.lines.map(l => (l || '').trim()).filter(Boolean)
    },
  },
})
