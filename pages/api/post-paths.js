import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import { fetchGlobalAllData } from '@/lib/db/SiteDataApi'

/**
 * 文章路径清单（供 middleware 做伪静态唯一化 308 使用）
 * 返回 PSEUDO_STATIC 开关与归一化后的文章路径（统一去掉 .html，便于双向比对）
 */

let cache: { at: number; payload: any } = { at: 0, payload: null }
const CACHE_TTL_MS = 5 * 60 * 1000

function normalizePath(value: any) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  if (
    /^(https?:)?\/\//i.test(raw) ||
    raw.startsWith('#') ||
    /^(mailto:|tel:)/i.test(raw)
  ) {
    return ''
  }
  const cutIndex = raw.search(/[?#]/)
  const withoutQuery = cutIndex === -1 ? raw : raw.slice(0, cutIndex)
  const path = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`
  const normalized = path.replace(/\.html$/i, '').replace(/\/+$/, '')
  return normalized === '/' ? '' : normalized
}

async function buildPayload() {
  const pageIds = String(BLOG.NOTION_PAGE_ID || '').split(',')
  const firstId = pageIds[0] || ''
  const pageId = firstId.includes(':') ? firstId.split(':')[1] || '' : firstId

  const props = await fetchGlobalAllData({
    from: 'api-post-paths',
    pageId,
    locale: BLOG.LANG
  })

  const NOTION_CONFIG = props?.NOTION_CONFIG
  const enabled = !!siteConfig('PSEUDO_STATIC', false, NOTION_CONFIG)
  const pages: any[] = Array.isArray(props?.allPages) ? props.allPages : []
  const posts = Array.from(
    new Set(
      pages
        .filter(page => page && page.type === 'Post')
        .map(page => normalizePath(page.href || page.slug))
        .filter(Boolean)
    )
  )

  return { ok: true, enabled, posts, updatedAt: Date.now() }
}

export default async function handler(req: any, res: any) {
  try {
    if (!cache.payload || Date.now() - cache.at > CACHE_TTL_MS) {
      cache.payload = await buildPayload()
      cache.at = Date.now()
    }
    res.setHeader(
      'Cache-Control',
      'public, max-age=60, stale-while-revalidate=300'
    )
    res.status(200).json(cache.payload)
  } catch (error) {
    // 出错时返回 ok=false，middleware 据此不跳转（避免方向错的 308）
    console.error('[api/post-paths] failed', error)
    res.status(200).json({ ok: false, enabled: false, posts: [] })
  }
}
