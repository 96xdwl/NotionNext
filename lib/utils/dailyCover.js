import BLOG from '@/blog.config'

/**
 * 每日封面：把配置里的模板按“当天日期”实例化成一张具体图片地址。
 *
 * 所有主题的 hero 都吃 siteInfo.pageCover（少数还读 HOME_BANNER_IMAGE），
 * 所以在 pages/_app.js 里把这一个字段换掉，切任何主题都能自动每日换图。
 *
 * 支持占位符：{ymd} 20261219 / {ym} 202612 / {doy} 1-366
 * 例：
 *   https://picsum.photos/seed/i5dy-{ymd}/1920/1080   按日固定换图，约 220KB
 *   https://api.bimg.cc/today                          必应每日一图，约 320KB
 *
 * 关闭方式：配置 DAILY_COVER_URL 为空字符串或 false。
 */

// 默认图源：必应每日一图（源站自己 302 到当天文件，缓存 1 小时）
export const DAILY_COVER_DEFAULT = 'https://api.bimg.cc/today'

// 备选：按日期固定换图（fastly CDN，体积更小）
export const DAILY_COVER_PICSUM = 'https://picsum.photos/seed/i5dy-{ymd}/1920/1080'

/**
 * @param {*} template 封面模板，支持 {ymd}/{ym}/{doy} 占位符
 * @param {*} tzOffset 以哪个时区跨天（小时），默认 +8 北京时间
 * @returns {string} 当天封面地址；模板为空或 false 时返回空字符串
 */
export function buildDailyCover(template, tzOffset) {
  if (!template || template === 'false' || typeof template !== 'string') {
    return ''
  }
  const offset = Number(tzOffset)
  const hours = Number.isFinite(offset) ? offset : 8
  const local = new Date(Date.now() + hours * 3600 * 1000)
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
 * 从 NOTION_CONFIG / blog.config 里读出模板并实例化
 * @param {object} notionConfig 页面 props 上的 NOTION_CONFIG
 * @returns {string}
 */
export function resolveDailyCover(notionConfig) {
  const template =
    notionConfig?.DAILY_COVER_URL ??
    BLOG.DAILY_COVER_URL ??
    DAILY_COVER_DEFAULT
  const tz = notionConfig?.DAILY_COVER_TZ_OFFSET ?? BLOG.DAILY_COVER_TZ_OFFSET
  return buildDailyCover(template, tz)
}
