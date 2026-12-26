import { useEffect, useState } from 'react'
import { siteConfig } from '@/lib/config'
import { useGlobal } from '@/lib/global'
import { loadExternalResource } from '@/lib/utils'
import SmartLink from '@/components/SmartLink'
import Card from './Card'

/** 侧边栏最近评论条数 */
const RECENT_COUNT = 6

/**
 * Twikoo 最近评论（侧边栏卡片）
 * 复用文章页同一套 Twikoo 配置（COMMENT_TWIKOO_ENV_ID / CDN），客户端拉取；
 * 未配置、加载失败或无评论时静默降级，不影响页面。
 * @returns {JSX.Element}
 */
const HexoRecentTwikoo = () => {
  const { locale } = useGlobal()
  const envId = siteConfig('COMMENT_TWIKOO_ENV_ID')
  const cdnURL = siteConfig('COMMENT_TWIKOO_CDN_URL')
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(Boolean(envId))
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!envId) {
      return
    }
    let cancelled = false

    const load = async () => {
      try {
        await loadExternalResource(cdnURL, 'js')
        const twikoo = window?.twikoo
        if (!twikoo || typeof twikoo.getRecentComments !== 'function') {
          throw new Error('twikoo unavailable')
        }
        const res = await twikoo.getRecentComments({
          envId,
          pageSize: RECENT_COUNT,
          includeReply: false
        })
        if (cancelled) {
          return
        }
        setComments(Array.isArray(res) ? res : res?.data || [])
      } catch (err) {
        if (!cancelled) {
          console.error('twikoo recent comments load failed', err)
          setFailed(true)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [envId, cdnURL])

  if (!envId) {
    return null
  }

  return (
    <Card>
      <div className='mb-2 px-1 justify-between'>
        <i className='mr-2 fas fa-comment' />
        {locale.COMMON.RECENT_COMMENTS}
      </div>

      {loading && (
        <div className='text-sm text-gray-400'>
          Loading...<i className='ml-2 fas fa-spinner animate-spin' />
        </div>
      )}

      {!loading && failed && <div className='text-sm text-gray-400'>--</div>}

      {!loading && !failed && comments.length === 0 && (
        <div className='text-sm text-gray-400'>No Comments</div>
      )}

      {!loading &&
        !failed &&
        comments.map((comment) => {
          const href = {
            pathname: comment.url,
            hash: comment.id,
            query: { target: 'comment' }
          }
          return (
            <SmartLink
              key={comment.id}
              href={href}
              className='flex items-start gap-2 py-2 group'>
              {comment.avatar && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={comment.avatar}
                  alt={comment.nick || 'avatar'}
                  className='w-7 h-7 rounded-full object-cover shrink-0'
                  loading='lazy'
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                />
              )}
              <div className='min-w-0 flex-1'>
                <div
                  className='dark:text-gray-200 text-sm line-clamp-2'
                  dangerouslySetInnerHTML={{ __html: comment.comment || '' }}
                />
                <div className='dark:text-gray-400 text-gray-400 text-xs text-right pt-1'>
                  --{comment.nick}
                </div>
              </div>
            </SmartLink>
          )
        })}
    </Card>
  )
}

export default HexoRecentTwikoo
