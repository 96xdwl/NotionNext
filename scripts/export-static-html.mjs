#!/usr/bin/env node
// 构建后清理：历史静态化产物（方案 D 已回退，首页恢复函数渲染 + ISR 自动刷新）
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
