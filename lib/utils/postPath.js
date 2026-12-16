/**
 * 站内链接的伪静态（.html）处理
 *
 * 规则：只有 type=Post 的文章带 .html；页面（关于我/友链/作品集）、菜单、
 * 系统路由（归档/分类/标签）一律不带。同一篇文章只保留一种地址，另一种 301/308。
 */

import { siteConfig } from '@/lib/config'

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
 * - 只处理以 / 开头的站内路径；外部链接、锚点、mailto/tel 原样返回
 * - 已有扩展名（.html/.png/.xml 等，包括 .html 本身）不重复追加
 * - 根路径 /、目录式路径 /a/b/、系统路由（archive/category/tag/search/api 等）不处理
 * - 动态路由（如 /search/[keyword]）不处理
 * @param {string} href 链接
 * @param {boolean} enabled 是否开启伪静态（PSEUDO_STATIC）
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
 * 数据层已把「slug → Nº ID → UUID」的兜底结果写进 post.href（文章已带 .html），
 * 这里只拼前缀，不再补后缀，避免页面被误加 .html。
 * @param {*} post 文章/页面对象
 * @param {string} base 可选前缀，例如 SUB_PATH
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
 * 伪静态唯一化（页面内兜底）：同一篇文章只保留一种 URL 形式
 * - 开启 PSEUDO_STATIC：只留 .html，不带后缀 301/308 到 .html
 * - 关闭 PSEUDO_STATIC：只留无后缀，带 .html 301/308 回无后缀
 * - 只对 type=Post 生效，页面/菜单/公告不参与（middleware 拿不到清单时由这里兜底）
 * 静态导出（EXPORT=true）与构建期预渲染都不能返回 redirect，直接跳过
 * @param {object} post 已解析出的文章
 * @param {string[]} segments 当前请求的路径片段
 * @param {object} NOTION_CONFIG 站点配置
 * @returns {{redirect: {destination: string, permanent: boolean}} | null}
 */
export function getPseudoStaticRedirect(post, segments = [], NOTION_CONFIG) {
  if (!post || post.type !== 'Post' || process.env.EXPORT === 'true') {
    return null
  }
  // 构建期预渲染不允许从 getStaticProps 返回 redirect（Next 会直接让构建失败），
  // 唯一化由 middleware 在运行时做 308，这里只在运行时当兜底。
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
 * 让 getStaticProps 的返回值可序列化
 * Next 不允许 props 里出现 undefined（会直接导致构建或渲染失败），
 * 文章解析走进兜底分支时 prev/next/recommendPosts 可能缺失，这里统一补齐。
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
  return result
}
