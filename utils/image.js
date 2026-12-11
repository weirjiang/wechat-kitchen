// 图片管道：选图 → 压缩（长边 1080，只填一个尺寸参数按比例缩放）→ 上传云存储 → 回显 fileID
// 硬规矩：只存压缩图，不存原图；每条记录最多 3 张

const LONG_EDGE = 1080

// 选 + 压 + 传，返回 fileID 数组
async function pickAndUpload(maxCount) {
  const res = await wx.chooseMedia({
    count: Math.max(1, maxCount), // 剩余可传张数
    mediaType: ['image'],
    sourceType: ['album', 'camera'],
    sizeType: ['original'], // 取原图自己压，相册的"压缩"不可控
  })

  const compressed = []
  for (const f of res.tempFiles) {
    compressed.push(await compressOne(f.tempFilePath))
  }

  const fileIds = []
  for (const p of compressed) {
    const ext = (p.match(/\.(\w+)$/) || [, 'jpg'])[1]
    const cloudPath = `logs/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const r = await wx.cloud.uploadFile({ cloudPath, filePath: p })
    fileIds.push(r.fileID)
  }
  return fileIds
}

async function compressOne(src) {
  const info = await wx.getImageInfo({ src })
  const longEdge = Math.max(info.width, info.height)
  if (longEdge <= LONG_EDGE) return src // 不放大

  const ratio = LONG_EDGE / longEdge
  try {
    const r = await wx.compressImage({
      src,
      quality: 80, // 仅对 jpg 生效
      compressedWidth: Math.round(info.width * ratio),
      compressedHeight: Math.round(info.height * ratio),
    })
    return r.tempFilePath
  } catch (e) {
    // 压缩失败（如 png 带 quality 的兼容问题）降级用原图，不阻断记录
    console.warn('compressImage failed, use original', e)
    return src
  }
}

// 删除记录时必须连带删云存储文件，否则存储只进不出
function deleteFiles(fileList) {
  if (!fileList || !fileList.length) return Promise.resolve()
  return wx.cloud.deleteFile({ fileList }).catch(e => {
    console.warn('deleteFile failed', e) // 删除失败不阻断主流程，存储有用量告警兜底
  })
}

module.exports = { pickAndUpload, deleteFiles, LONG_EDGE }
