import { siteConfig } from '@/lib/config'

/**
 * 未发布状态判定
 * - Published：正常公开
 * - Invisible / Draft：不应该能被直接访问（文章列表里也已不展示）
 * - 状态为空：视为已发布（避免老数据或清理过的记录被误伤）
 */
export function isPostPublished(post) {
  if (!post) {
    return false
  }
  const status = String(post.status || '').trim()
  if (!status) {
    return true
  }
  return status === 'Published'
}

// 伪静态不该补 .html 的系统路由前缀
const SYSTEM_PATH_PREFIXES = [
  '/api',
  '/_next',
  '/admin',
  '/auth',
  '/dashboard',
  '/search',
  '/sign-in',
  '/static',
  '/user',
  '/archive',
  '/category',
  '/tag',
  '/page'
]

const HTTP_LINK_REGEX = /^https?:\/\//i
const MAIL_OR_TEL_REGEX = /^(mailto:|tel:)/i

/**
 * 给文章路径补 .html 后缀
 */
export function toPseudoStaticHref(href, enabled = true) {
  if (!enabled || typeof href !== 'string' || !href) {
    return href
  }
  if (!href.startsWith('/') || href.startsWith('//')) {
    return href
  }
  const hashIndex = href.indexOf('#')
  const queryIndex = href.indexOf('?')
  let cut = href.length
  if (hashIndex > -1) {
    cut = Math.min(cut, hashIndex)
  }
  if (queryIndex > -1) {
    cut = Math.min(cut, queryIndex)
  }
  const pathname = href.slice(0, cut)
  const rest = href.slice(cut)
  if (!pathname || pathname === '/' || pathname.endsWith('/')) {
    return href
  }
  if (pathname.includes('[')) {
    return href
  }
  if (/\.[a-zA-Z0-9]{1,8}$/.test(pathname)) {
    return href
  }
  if (
    SYSTEM_PATH_PREFIXES.some(
      prefix => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    return href
  }
  return `${pathname}.html${rest}`
}

/**
 * 文章/页面的站内路径
 */
export function getPostPath(post, base = '') {
  const raw = String(post?.href || post?.slug || '').trim()
  if (!raw) {
    return `${base}/`
  }
  if (
    HTTP_LINK_REGEX.test(raw) ||
    raw.startsWith('//') ||
    raw.startsWith('#') ||
    MAIL_OR_TEL_REGEX.test(raw)
  ) {
    return raw
  }
  const path = raw.startsWith('/') ? raw : `/${raw}`
  return `${base}${path}`
}

/**
 * 伪静态唯一化（页面内兜底）
 * 构建期与静态导出都不返回 redirect（Next 会直接让构建失败）
 */
export function getPseudoStaticRedirect(post, segments = [], NOTION_CONFIG) {
  if (!post || post.type !== 'Post' || process.env.EXPORT === 'true') {
    return null
  }
  if (process.env.NEXT_PHASE === 'phase-production-build') {
    return null
  }
  const parts = segments
    .filter(segment => segment !== undefined && segment !== null && segment !== '')
    .map(segment => String(segment))
  if (!parts.length) {
    return null
  }
  const currentPath = `/${parts.join('/')}`
  const hasHtmlSuffix = /\.html$/i.test(currentPath)
  const cleanPath = currentPath.replace(/\.html$/i, '')
  const enabled = !!siteConfig('PSEUDO_STATIC', false, NOTION_CONFIG)

  if (enabled && !hasHtmlSuffix) {
    return { redirect: { destination: `${cleanPath}.html`, permanent: true } }
  }
  if (!enabled && hasHtmlSuffix) {
    return { redirect: { destination: cleanPath, permanent: true } }
  }
  return null
}

/**
 * 让 getStaticProps 的返回值可序列化，并补上缺失的标题
 * Next 不允许 props 里出现 undefined；空标题会渲染成 "undefined"。
 * @param {object} props resolvePostProps 的结果
 */
export function sanitizeStaticProps(props) {
  if (!props || typeof props !== 'object') {
    return props
  }
  const result = { ...props }
  if (result.post === undefined) {
    result.post = null
  }
  if (result.prev === undefined) {
    result.prev = null
  }
  if (result.next === undefined) {
    result.next = null
  }
  if (result.recommendPosts === undefined) {
    result.recommendPosts = []
  }
  if (result.latestPosts === undefined) {
    result.latestPosts = []
  }
  const post = result.post
  if (post && typeof post === 'object' && !post.title) {
    const fallbackTitle =
      String(post.slug || '').replace(/\.html$/i, '') || post.id || '未命名'
    result.post = { ...post, title: fallbackTitle }
  }
  return result
}
