import BLOG from '@/blog.config'

/**
 * 每日封面 —— 唯一入口就是 HOME_BANNER_IMAGE
 *
 * 同一个配置同时承担三种写法：
 *   1. 普通图片地址        → hero 就用这张图（不换）
 *   2. 带日期占位符的模板  → 按当天日期实例化，实现每天/每月换图
 *   3. 留空 或 false       → 不改写，回到 Notion 封面
 *
 * 占位符：{ymd} 20261219 / {ym} 202612 / {doy} 1-366
 * 例：
 *   https://api.bimg.cc/today                        必应每日一图（约 320KB）
 *   https://picsum.photos/seed/i5dy-{ymd}/1920/1080  按日固定一张（约 220KB）
 *
 * 跨天时区固定按北京时间（UTC+8）。
 */

// HOME_BANNER_IMAGE 配成已停服的图源时，自动用它兜底，避免首屏破图
const DAILY_COVER_FALLBACK = 'https://api.bimg.cc/today'
// source.unsplash.com 2024 年已停服（实测全部 503）
const UNAVAILABLE_SOURCE = /^https?:\/\/source\.unsplash\.com/i

/**
 * 把模板按“当天日期”实例化成一张具体图片地址
 * @param {string} template 图片地址或带 {ymd}/{ym}/{doy} 的模板
 * @returns {string} 实例化后的地址；模板为空时返回空字符串
 */
export function buildDailyCover(template) {
  if (!template || typeof template !== 'string') {
    return ''
  }
  const local = new Date(Date.now() + 8 * 3600 * 1000) // 北京时间
  const y = local.getUTCFullYear()
  const m = local.getUTCMonth() + 1
  const d = local.getUTCDate()
  const ymd = `${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`
  const dayOfYear = Math.floor(
    (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000
  )
  return template
    .replace(/\{ymd\}/g, ymd)
    .replace(/\{ym\}/g, ymd.slice(0, 6))
    .replace(/\{doy\}/g, String(dayOfYear))
}

/**
 * 从 HOME_BANNER_IMAGE 解析出今天该用的封面地址
 * @param {object} notionConfig 页面 props 上的 NOTION_CONFIG
 * @returns {string} 空字符串表示“不改写，用 Notion 封面”
 */
export function resolveDailyCover(notionConfig) {
  const raw = notionConfig?.HOME_BANNER_IMAGE ?? BLOG.HOME_BANNER_IMAGE

  if (raw === false || raw === 0 || raw === 'false') {
    return ''
  }
  if (typeof raw !== 'string' || !raw.trim()) {
    return ''
  }
  const template = UNAVAILABLE_SOURCE.test(raw.trim())
    ? DAILY_COVER_FALLBACK
    : raw.trim()

  return buildDailyCover(template)
}
