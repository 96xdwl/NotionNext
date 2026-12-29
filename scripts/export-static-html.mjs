#!/usr/bin/env node
/**
 * 构建期静态化（方案 D）
 *
 * 目的：让 SSG 页面在边缘静态层直接命中，绕开 Node 云函数冷启动。
 * 做法：next build 结束后，把 .next/server/pages 下已预渲染的 .html 规范化复制到 public/__static/。
 *
 * Next 在本项目的产物布局（i18n 开启）：
 *   zh-CN.html                    → 首页
 *   zh-CN/archive.html            → /archive
 *   zh-CN/article/62.html.html    → /article/62.html（双层后缀）
 *
 * 规范化规则：
 *   zh-CN.html                 → index.html
 *   zh-CN/xxx.html             → xxx.html
 *   zh-CN/xxx.html.html        → xxx.html
 *   含 [ ] 占位的动态模板页 → 跳过
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const nextDir = path.join(root, '.next')
const srcDir = path.join(nextDir, 'server', 'pages')
const publicDir = path.join(root, 'public')
const outDir = path.join(publicDir, '__static')
const LOCALE_DIR = 'zh-CN'

function walk(dir, base = '', depth = 0) {
  const result = []
  if (depth > 6) return result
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
      result.push(...walk(abs, rel, depth + 1))
    } else if (entry.isFile()) {
      result.push({ abs, rel })
    }
  }
  return result
}

function normalize(rel) {
  if (!rel.endsWith('.html')) return null
  let name = rel
  if (name === `${LOCALE_DIR}.html`) return 'index.html'
  if (name.startsWith(`${LOCALE_DIR}/`)) name = name.slice(LOCALE_DIR.length + 1)
  name = name.replace(/\.html$/, '').replace(/\.html$/, '') + '.html'
  if (name === '404.html' || name === '500.html') return null
  if (name.includes('[') || name.includes(']')) return null
  if (name.startsWith('api/')) return null
  if (name.startsWith('_')) return null
  return name
}

function main() {
  const diag = []
  diag.push(`cwd=${root}`)
  if (!fs.existsSync(srcDir)) {
    diag.push('pagesDirMissing')
    fs.mkdirSync(publicDir, { recursive: true })
    fs.writeFileSync(path.join(publicDir, '__static-diag.txt'), diag.join('\n'))
    console.warn('[static-export] 未找到 .next/server/pages')
    return
  }

  fs.mkdirSync(outDir, { recursive: true })

  const htmls = walk(srcDir).filter(item => item.rel.endsWith('.html'))
  diag.push(`htmlFound=${htmls.length}`)

  let copied = 0
  let bytes = 0
  const written = []
  const skipped = []

  for (const item of htmls) {
    const target = normalize(item.rel)
    if (!target) {
      skipped.push(item.rel)
      continue
    }
    const dest = path.join(outDir, target)
    try {
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.copyFileSync(item.abs, dest)
      written.push(target)
      copied += 1
      bytes += fs.statSync(dest).size
    } catch (err) {
      diag.push(`copyFail ${target}: ${err?.message}`)
    }
  }

  diag.push(`copied=${copied}`)
  diag.push(`bytes=${bytes}`)
  diag.push(`indexExists=${fs.existsSync(path.join(outDir, 'index.html'))}`)
  diag.push(`written=${written.slice(0, 20).join('|')}`)
  diag.push(`skipped=${skipped.length}`)

  try {
    fs.writeFileSync(path.join(publicDir, '__static-diag.txt'), diag.join('\n'))
  } catch (err) {
    console.warn('[static-export] 诊断写入失败', err?.message)
  }

  console.log(`[static-export] ${diag.join(' ; ')}`)
}

try {
  main()
} catch (err) {
  console.warn('[static-export] 整体失败，已忽略：', err?.message)
}
