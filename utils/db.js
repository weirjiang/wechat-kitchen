// 集合引用统一入口。所有页面从这里拿 db / 指令 / 集合引用，禁止各自 wx.cloud.database()
// 注意：lazy 创建，必须在 App.onLaunch 的 wx.cloud.init 之后首次调用

let _db = null
let _ = null

function getDb() {
  if (!_db) {
    _db = wx.cloud.database()
    _ = _db.command
  }
  return _db
}

module.exports = {
  get db() { return getDb() },
  get _() { return getDb().command },
  get recipes() { return getDb().collection('recipes') },
  get logs() { return getDb().collection('logs') },
  // 云函数统一走这里，方便统一错误上报
  call(name, data = {}) {
    return wx.cloud.callFunction({ name, data }).then(res => res.result)
  },
}
