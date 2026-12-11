App({
  globalData: {
    appName: '叫我厨',
    // 云开发环境 ID：开通云开发后填入（也可在云开发控制台复制）
    cloudEnvId: 'my-cook-d4gtilkv2c16f4c99',
    categories: ['荤', '素', '汤', '主食', '凉菜'],
    durations: ['20分钟内', '20-60分钟', '炖煮级'],
  },
  onLaunch() {
    if (!wx.cloud) {
      console.error('基础库过低，请升级到 2.2.3 以上以使用云能力')
      return
    }
    wx.cloud.init({
      env: this.globalData.cloudEnvId,
      traceUser: true,
    })
  },
})
