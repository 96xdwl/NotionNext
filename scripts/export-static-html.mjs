#!/usr/bin/env node
/**
 * 构建期静态化（方案 4：边缘静态外壳 + 客户端补数据）
 *
 * 1) next build 后，把 .next/server/pages 下已预渲染的 .html 规范化复制到 public/__static/
 * 2) 给首页副本的 __NEXT_DATA__.pageProps 打上 staticSnapshot 标记：
 *    只有静态副本会触发客户端拉取 /api/home-list 刷新列表，函数渲染的页面不受影响
 * 3) 给首页副本注入「资源失配自愈」脚本：
 *    静态副本是构建快照，里面写死了当次 buildId 的 _next/static 路径；一旦部署换了 buildId，
 *    边缘上仍被缓存的旧快照会加载已删除的 chunk（返回 text/html，被 nosniff 拦截），页面停在遮罩层。
 *    自愈脚本会用 cache-busting 参数重新请求自身，拿到新部署的快照，白屏窗口从最长 1 小时降到约 2 秒。
 * 4) 清理历史探针文件，输出 public/__static-diag.txt 便于线上核对
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const srcDir = path.join(root, '.next', 'server', 'pages')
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

// 资源失配自愈：探测 _buildManifest.js 是否仍是 JS，不是就带 __r 参数重载自身
const SELF_HEAL = [
  '<script>(function(){try{',
  "var k='__eoSelfHeal';",
  'function heal(){try{var n=+(sessionStorage.getItem(k)||0);if(n>=2){return}sessionStorage.setItem(k,n+1)}catch(e){}',
  "var u=location.pathname+location.search+(location.search?'&':'?')+'__r='+Date.now();",
  'location.replace(u)}',
  'function check(){',
  "var s=document.querySelector('script[src*=\"_buildManifest\"]');",
  'if(s&&s.getAttribute("src")){',
  'fetch(s.getAttribute("src"),{cache:"no-store"}).then(function(r){',
  'var c=r.headers.get("content-type")||"";',
  'if(!r.ok||c.indexOf("javascript")<0){heal()}}).catch(function(){})}}',
  'setTimeout(check,1500)',
  '}catch(e){}})();',
  '</script>'
].join('')

function markSnapshot(file) {
  try {
    let html = fs.readFileSync(file, 'utf8')
    if (html.indexOf('staticSnapshot') < 0) {
      const anchor = '"pageProps":{'
      const at = html.indexOf(anchor)
      if (at >= 0) {
        html =
          html.slice(0, at + anchor.length) +
          '"staticSnapshot":true,' +
          html.slice(at + anchor.length)
      }
    }
    if (html.indexOf('__eoSelfHeal') < 0) {
      const closeAt = html.lastIndexOf('</body>')
      if (closeAt >= 0) {
        html = html.slice(0, closeAt) + SELF_HEAL + html.slice(closeAt)
      }
    }
    fs.writeFileSync(file, html)
    return 'ok'
  } catch (err) {
    return 'fail:' + (err && err.message)
  }
}

function main() {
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
  const indexPath = path.join(outDir, 'index.html')
  diag.push('indexExists=' + fs.existsSync(indexPath))
  diag.push(
    'indexMark=' + (fs.existsSync(indexPath) ? markSnapshot(indexPath) : 'missing')
  )
  diag.push('written=' + written.slice(0, 20).join('|'))
  diag.push('skipped=' + skipped)

  try {
    fs.rmSync(path.join(publicDir, '__eo-gen-probe.html'), { force: true })
  } catch (err) {
    diag.push('cleanFail probe')
  }

  try {
    fs.writeFileSync(path.join(publicDir, '__static-diag.txt'), diag.join('\n'))
  } catch (err) {
    console.warn('[static-export] 诊断写入失败', err && err.message)
  }

  console.log('[static-export] ' + diag.join(' ; '))
}

try {
  main()
} catch (err) {
  console.warn('[static-export] 整体失败，已忽略：', err && err.message)
}
