#!/usr/bin/env node
/**
 * 构建期静态化（方案 D）
 *
 * 目的：让 SSG 页面（首页、文章页）在边缘静态层直接命中，绕开 Node 云函数冷启动。
 * 做法：next build 结束后，把 .next/server/pages 下已预渲染的 .html 复制到 public/__static/。
 *       public 目录由 Makers 边缘静态层托管且 immutable，命中后不再进入函数。
 *
 * 说明：
 * - 仅复制静态可预渲染的页面，不碰 API、_app、_document、404/500。
 * - 内容刷新依赖下一次构建：Notion 改动需重新部署才会反映到静态副本。
 * - 任何异常都只告警、不中断构建（避免拖垮整站发布）。
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const srcDir = path.join(root, '.next', 'server', 'pages')
const publicDir = path.join(root, 'public')
const outDir = path.join(publicDir, '__static')

function walk(dir, base = '') {
  const result = []
  let entries = []
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return result
  }
  for (const entry of entries) {
    const rel = base ? `${base}/${entry.name}` : entry.name
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      result.push(...walk(abs, rel))
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      result.push({ abs, rel })
    }
  }
  return result
}

function shouldSkip(rel) {
  const name = rel.split('/').pop() || ''
  if (name.startsWith('_')) return true
  if (name === '404.html' || name === '500.html') return true
  if (rel.startsWith('api/')) return true
  return false
}

function main() {
  if (!fs.existsSync(srcDir)) {
    console.warn('[static-export] .next/server/pages 不存在，跳过')
    return
  }
  fs.mkdirSync(outDir, { recursive: true })

  const files = walk(srcDir).filter(item => !shouldSkip(item.rel))
  let copied = 0
  let bytes = 0

  for (const item of files) {
    const dest = path.join(outDir, item.rel)
    try {
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.copyFileSync(item.abs, dest)
      copied += 1
      bytes += fs.statSync(dest).size
    } catch (err) {
      console.warn('[static-export] 复制失败', item.rel, err?.message)
    }
  }

  // 探针：验证构建期写入 public 的文件是否会被静态发布
  try {
    fs.writeFileSync(path.join(publicDir, '__eo-gen-probe.html'), 'gen-ok')
  } catch (err) {
    console.warn('[static-export] 探针写入失败', err?.message)
  }

  console.log(
    `[static-export] 复制 ${copied} 个 HTML，合计 ${(bytes / 1024 / 1024).toFixed(2)} MB → public/__static`
  )
  if (!fs.existsSync(path.join(outDir, 'index.html'))) {
    console.warn('[static-export] 警告：未发现 index.html，首页可能不是 SSG')
  }
}

try {
  main()
} catch (err) {
  console.warn('[static-export] 整体失败，已忽略：', err?.message)
}
