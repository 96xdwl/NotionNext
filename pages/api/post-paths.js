import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import { fetchGlobalAllData } from '@/lib/db/SiteDataApi'
import { isPostPublished } from '@/lib/utils/postPath'

/**
 * 文章路径清单（供 middleware 做伪静态唯一化 308 使用）
 * 只收录已发布的文章（Invisible/Draft 不参与，避免把 404 路径当成文章）
 */

const CACHE_TTL_MS = 5 * 60 * 1000
let cacheAt = 0
let cachePayload = null

function normalizePath(value) {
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

  const NOTION_CONFIG = props && props.NOTION_CONFIG
  const enabled = !!siteConfig('PSEUDO_STATIC', false, NOTION_CONFIG)
  const pages = props && Array.isArray(props.allPages) ? props.allPages : []
  const posts = Array.from(
    new Set(
      pages
        .filter(page => page && page.type === 'Post' && isPostPublished(page))
        .map(page => normalizePath(page.href || page.slug))
        .filter(Boolean)
    )
  )

  return { ok: true, enabled, posts, updatedAt: Date.now() }
}

export default async function handler(req, res) {
  try {
    if (!cachePayload || Date.now() - cacheAt > CACHE_TTL_MS) {
      cachePayload = await buildPayload()
      cacheAt = Date.now()
    }
    res.setHeader(
      'Cache-Control',
      'public, max-age=60, stale-while-revalidate=300'
    )
    res.status(200).json(cachePayload)
  } catch (error) {
    console.error('[api/post-paths] failed', error)
    res.status(200).json({ ok: false, enabled: false, posts: [] })
  }
}
