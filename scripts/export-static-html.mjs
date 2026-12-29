#!/usr/bin/env node
/**
 * 构建期静态化（方案 D）v4
 *
 * 目的：让首页在边缘静态层直接命中，彻底绕开 Node 云函数冷启动。
 *
 * 步骤：
 *  1) next build 结束后，把 .next/server/pages 下已预渲染的 .html 规范化复制到 public/__static/（保底）
 *  2) 再启动一次本地 next start（去掉 BUILD_MODE，避免构建态数据裁剪），
 *     HTTP 抓取运行时渲染的根路径完整 HTML，若比构建态副本更大则覆盖 public/__static/index.html
 *  3) 统计写入 public/__static-diag.txt 便于线上核对
 *
 * 产物布局（i18n 开启）：
 *   zh-CN.html                 -> 首页
 *   zh-CN/archive.html         -> /archive
 *   zh-CN/article/62.html.html -> /article/62.html（双层后缀）
 *
 * 规范化规则：
 *   zh-CN.html            -> index.html
 *   zh-CN/xxx.html        -> xxx.html
 *   zh-CN/xxx.html.html   -> xxx.html
 *   含方括号占位的动态模板页 -> 跳过
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

const root = process.cwd()
const nextDir = path.join(root, '.next')
const srcDir = path.join(nextDir, 'server', 'pages')
const publicDir = path.join(root, 'public')
const outDir = path.join(publicDir, '__static')
const LOCALE_DIR = 'zh-CN'
const SITE_URL = process.env.STATIC_SNAPSHOT_SITE_URL || 'https://blog.i5dy.com'
const PORT = Number(process.env.STATIC_SNAPSHOT_PORT || 31337)
const ARTICLE_MARK = 'href="/article/'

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
    const rel = base ? base + '/' + entry.name : entry.name
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      result.push(...walk(abs, rel, depth + 1))
    } else if (entry.isFile()) {
      result.push({ abs, rel })
    }
  }
  return result
}

function stripHtmlExt(name) {
  let out = name
  while (out.endsWith('.html')) out = out.slice(0, out.length - 5)
  return out + '.html'
}

function normalize(rel) {
  if (!rel.endsWith('.html')) return null
  if (rel.indexOf(LOCALE_DIR + '/') !== 0) {
    if (rel === LOCALE_DIR + '.html') return 'index.html'
    return null
  }
  let name = rel.slice(LOCALE_DIR.length + 1)
  name = stripHtmlExt(name)
  if (name === '404.html' || name === '500.html') return null
  if (name.indexOf('[') >= 0 || name.indexOf(']') >= 0) return null
  if (name.indexOf('api/') === 0) return null
  if (name.indexOf('_') === 0) return null
  return name
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

function normalizeHost(html) {
  return html
    .split('http://127.0.0.1:' + PORT).join(SITE_URL)
    .split('http://localhost:' + PORT).join(SITE_URL)
}

function articleCount(html) {
  const seen = new Set()
  let idx = 0
  while (true) {
    idx = html.indexOf(ARTICLE_MARK, idx)
    if (idx === -1) break
    const rest = html.slice(idx + ARTICLE_MARK.length)
    const q = rest.indexOf('"')
    if (q > 0) seen.add(rest.slice(0, q))
    idx += ARTICLE_MARK.length
  }
  return seen.size
}

async function snapshotHome(diag) {
  const dest = path.join(outDir, 'index.html')
  const before = fs.existsSync(dest) ? fs.statSync(dest).size : 0
  const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next')
  if (!fs.existsSync(nextBin)) {
    diag.push('runtimeSkipNoNextBin')
    return
  }

  const env = Object.assign({}, process.env, { NODE_ENV: 'production', PORT: String(PORT) })
  delete env.BUILD_MODE
  delete env.NEXT_PHASE

  let child
  try {
    child = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
      cwd: root,
      env,
      stdio: 'ignore'
    })
  } catch (err) {
    diag.push('runtimeSpawnFail: ' + err.message)
    return
  }

  try {
    let html = ''
    const deadline = Date.now() + 150000
    while (Date.now() < deadline) {
      await sleep(2000)
      try {
        const res = await fetch('http://127.0.0.1:' + PORT + '/', {
          signal: AbortSignal.timeout(60000)
        })
        if (res.ok) {
          const body = await res.text()
          if (body && body.length > 2000) {
            html = normalizeHost(body)
            break
          }
        } else {
          diag.push('runtimeStatus=' + res.status)
        }
      } catch (err) {
        const msg = String(err && err.message ? err.message : err)
        if (!(msg.indexOf('abort') >= 0 || msg.indexOf('timeout') >= 0 || msg.indexOf('ECONNREFUSED') >= 0 || msg.indexOf('fetch failed') >= 0)) {
          diag.push('runtimeFetchErr: ' + msg)
        }
      }
    }

    if (!html) {
      diag.push('runtimeFail: 未取到运行时首页')
      return
    }

    diag.push('runtimeBytes=' + html.length)
    diag.push('runtimeCards=' + articleCount(html))
    diag.push('buildBytes=' + before)

    if (html.length > before) {
      fs.writeFileSync(dest, html)
      diag.push('runtimeUsed=true')
    } else {
      diag.push('runtimeUsed=false(保留构建态副本)')
    }
  } finally {
    try {
      if (child) child.kill('SIGKILL')
    } catch {}
  }
}

async function main() {
  const diag = []
  diag.push('cwd=' + root)
  if (!fs.existsSync(srcDir)) {
    diag.push('pagesDirMissing')
    fs.mkdirSync(publicDir, { recursive: true })
    fs.writeFileSync(path.join(publicDir, '__static-diag.txt'), diag.join('\n'))
    console.warn('[static-export] 未找到 .next/server/pages')
    return
  }

  fs.mkdirSync(outDir, { recursive: true })

  const htmls = walk(srcDir).filter(item => item.rel.endsWith('.html'))
  diag.push('htmlFound=' + htmls.length)

  let copied = 0
  let bytes = 0
  const written = []
  let skipped = 0

  for (const item of htmls) {
    const target = normalize(item.rel)
    if (!target) {
      skipped += 1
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
      diag.push('copyFail ' + target + ': ' + err.message)
    }
  }

  diag.push('copied=' + copied)
  diag.push('bytes=' + bytes)
  diag.push('indexExists=' + fs.existsSync(path.join(outDir, 'index.html')))
  diag.push('written=' + written.slice(0, 20).join('|'))
  diag.push('skipped=' + skipped)

  await snapshotHome(diag)

  try {
    fs.writeFileSync(path.join(publicDir, '__static-diag.txt'), diag.join('\n'))
  } catch (err) {
    console.warn('[static-export] 诊断写入失败', err && err.message)
  }

  console.log('[static-export] ' + diag.join(' ; '))
}

main().catch(err => {
  console.warn('[static-export] 整体失败，已忽略：', err && err.message)
})
