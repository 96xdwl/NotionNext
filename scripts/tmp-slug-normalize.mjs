import fs from 'fs'

// trigger run
const file = 'lib/db/SiteDataApi.js'
let source = fs.readFileSync(file, 'utf8')

const startMarker = '  const findPost = () => {'
const endMarker = '\n  let post\n'

const start = source.indexOf(startMarker)
const end = source.indexOf(endMarker, start)

if (start < 0 || end < 0) {
  console.error('findPost block not found, abort')
  process.exit(1)
}

const newBlock = `  // .html 归一化：文章 slug 里带伪静态后缀，请求可能带或不带 .html，两种都要能命中
  const normalizeForMatch = value =>
    String(value || '')
      .split('?')[0]
      .split('#')[0]
      .replace(/\\/+$/, '')
      .replace(/\\.html$/i, '')
      .replace(/^\\/+/, '')
  const findPost = () => {
    if (!props?.allPages) return null
    const target = normalizeForMatch(fullSlug)
    const pages = props.allPages.filter(p => p && !p.type?.includes('Menu'))
    return (
      // 1. 完整 slug 精确匹配
      pages.find(p => p.slug === fullSlug) ||
      // 2. 忽略 .html 后缀后匹配 slug / href（兼容旧链接与搜索引擎收录）
      pages.find(p => normalizeForMatch(p.slug) === target) ||
      pages.find(p => normalizeForMatch(p.href) === target) ||
      // 3. UUID 匹配
      props.allPages.find(p => /^[a-f0-9-]{32,36}$/i.test(lastSegment || '') &&
        normalizePostId(p?.id) === normalizePostId(lastSegment)) ||
      null
    )
  }
`

source = source.slice(0, start) + newBlock + source.slice(end)
fs.writeFileSync(file, source)
console.log('patched findPost')
