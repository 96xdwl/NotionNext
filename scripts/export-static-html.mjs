#!/usr/bin/env node
/**
 * 构建期静态化（方案 D）
 *
 * 目的：让 SSG 页面（首页、文章页）在边缘静态层直接命中，绕开 Node 云函数冷启动。
 * 做法：next build 结束后，把已预渲染的 .html 复制到 public/__static/。
 * public 目录由 Makers 边缘静态层托管，命中后不再进入函数。
 *
 * v2：增加产物诊断（页面清单、目录扫描结果），便于定位产物结构。
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const nextDir = path.join(root, '.next')
const srcDir = path.join(nextDir, 'server', 'pages')
const publicDir = path.join(root, 'public')
const outDir = path.join(publicDir, '__static')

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

function shouldSkip(rel) {
  const name = rel.split('/').pop() || ''
  if (name.startsWith('_')) return true
  if (name === '404.html' || name === '500.html') return true
  if (rel.startsWith('api/')) return true
  return false
}

function main() {
  const diag = []
  diag.push(`cwd=${root}`)
  diag.push(`pagesDirExists=${fs.existsSync(srcDir)}`)
  diag.push(`nextDirExists=${fs.existsSync(nextDir)}`)

  fs.mkdirSync(outDir, { recursive: true })

  // 诊断：转存 pages-manifest，看 Next 自己怎么描述路由产物
  for (const name of ['pages-manifest.json', 'prerender-manifest.json']) {
    const src = path.join(nextDir, 'server', name)
    if (fs.existsSync(src)) {
      try {
        fs.copyFileSync(src, path.join(outDir, `__${name}`))
        diag.push(`copied ${name}`)
      } catch (err) {
        diag.push(`copy ${name} failed: ${err?.message}`)
      }
    } else {
      diag.push(`missing ${name}`)
    }
  }

  let copied = 0
  let bytes = 0
  let htmlFound = 0

  if (fs.existsSync(srcDir)) {
    const all = walk(srcDir)
    diag.push(`scanTotal=${all.length}`)
    diag.push(
      `topLevel=${fs
        .readdirSync(srcDir)
        .slice(0, 30)
        .join('|')}`
    )
    const htmls = all.filter(item => item.rel.endsWith('.html'))
    htmlFound = htmls.length
    diag.push(`htmlFound=${htmlFound}`)
    diag.push(`htmlSample=${htmls.slice(0, 8).map(i => i.rel).join('|')}`)

    for (const item of htmls) {
      if (shouldSkip(item.rel)) continue
      const dest = path.join(outDir, item.rel)
      try {
        fs.mkdirSync(path.dirname(dest), { recursive: true })
        fs.copyFileSync(item.abs, dest)
        copied += 1
        bytes += fs.statSync(dest).size
      } catch (err) {
        diag.push(`copyFail ${item.rel}: ${err?.message}`)
      }
    }
  }

  diag.push(`copied=${copied}`)
  diag.push(`bytes=${bytes}`)
  diag.push(`indexExists=${fs.existsSync(path.join(outDir, 'index.html'))}`)

  try {
    fs.writeFileSync(path.join(publicDir, '__eo-gen-probe.html'), 'gen-ok')
    fs.writeFileSync(path.join(outDir, '__diag.txt'), diag.join('\n'))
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
