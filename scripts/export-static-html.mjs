#!/usr/bin/env node
// 构建后清理：历史静态化产物（方案 D / 方案 4 均已回退，首页恢复函数渲染 + ISR 自动刷新）
// 回退原因：public/ 下的静态副本会被平台按 immutable 长缓存，新构建换了 buildId 后
// 旧 HTML 仍指向已被删除的 /_next/static/<旧buildId>/*，导致白屏。
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const targets = [
  path.join(root, 'public', '__static'),
  path.join(root, 'public', '__static-diag.txt'),
  path.join(root, 'public', '__eo-gen-probe.html')
]

for (const target of targets) {
  try {
    fs.rmSync(target, { recursive: true, force: true })
  } catch (err) {
    console.warn('[static-cleanup] 清理失败', target, err && err.message)
  }
}

console.log('[static-cleanup] done')
