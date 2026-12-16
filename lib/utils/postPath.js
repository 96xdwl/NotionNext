/**
 * 站内链接的伪静态（.html）处理
 *
 * 背景：NotionNext 的 slug 由数据层按「slug 属性 → Notion「Nº ID」自动编号 →
 * 页面 UUID」三级优先级生成，且 **只有 type=Post 的文章才追加 .html**，
 * 页面（关于我/友链/作品集）、菜单、系统路由（归档/分类/标签）保持无后缀。
 * 本工具只负责“给文章类路径补后缀”的场景，会跳过系统路由。
 */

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
