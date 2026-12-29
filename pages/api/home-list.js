import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import { cleanPostSummaries, fetchGlobalAllData } from '@/lib/db/SiteDataApi'
import { isPostPublished } from '@/lib/utils/postPath'

/**
 * 首页文章列表（方案 4：边缘静态外壳 + 客户端取最新数据）
 *
 * 首页 / 由边缘静态副本直出，构建时列表可能落后；
 * 客户端挂载后请求本接口，用运行时数据覆盖列表，因此发文章无需重新部署。
 *
 * 边缘缓存 5 分钟，避免每次访问都叫醒 Node 云函数。
 */

const MEMO_TTL_MS = 60 * 1000
let memoAt = 0
let memoPayload = null

function resolvePageId() {
  const pageIds = String(BLOG.NOTION_PAGE_ID || '').split(',')
  const firstId = pageIds[0] || ''
  return firstId.includes(':') ? firstId.split(':')[1] || '' : firstId
}

async function buildPayload() {
  const props = await fetchGlobalAllData({
    from: 'api-home-list',
    pageId: resolvePageId(),
    locale: BLOG.LANG
  })

  const NOTION_CONFIG = props?.NOTION_CONFIG
  const perPage = Number(
    siteConfig('POSTS_PER_PAGE', 12, NOTION_CONFIG) || 12
  )
  const published = (props?.allPages || []).filter(
    page => page && page.type === 'Post' && isPostPublished(page)
  )
  const posts = cleanPostSummaries(published.slice(0, perPage)) || []

  return {
    ok: true,
    posts,
    postCount:
      typeof props?.postCount === 'number' ? props.postCount : published.length,
    perPage,
    updatedAt: Date.now()
  }
}

export default async function handler(req, res) {
  try {
    if (!memoPayload || Date.now() - memoAt > MEMO_TTL_MS) {
      memoPayload = await buildPayload()
      memoAt = Date.now()
    }
    res.setHeader(
      'Cache-Control',
      'public, max-age=60, s-maxage=300, stale-while-revalidate=600'
    )
    res.status(200).json(memoPayload)
  } catch (error) {
    console.error('[api/home-list] failed', error)
    res.status(200).json({ ok: false, posts: [] })
  }
}
