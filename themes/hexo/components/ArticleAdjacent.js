import LazyImage from '@/components/LazyImage'
import SmartLink from '@/components/SmartLink'
import CONFIG from '../config'
import { siteConfig } from '@/lib/config'
import { useGlobal } from '@/lib/global'

/**
 * 上一篇 / 下一篇文章导航（带封面缩略图）
 * @param {prev,next,siteInfo} param0
 * @returns
 */
export default function ArticleAdjacent({ prev, next, siteInfo }) {
  const { locale } = useGlobal()

  if (!siteConfig('HEXO_ARTICLE_ADJACENT', null, CONFIG)) {
    return <></>
  }
  if (!prev && !next) {
    return <></>
  }

  const cover = post =>
    post?.pageCoverThumbnail || post?.pageCover || siteInfo?.pageCover

  const href = post => post?.href || `/${post?.slug}`

  return (
    <section className='mt-8 grid grid-cols-1 gap-3 md:grid-cols-2'>
      {prev ? (
        <SmartLink
          href={href(prev)}
          title={prev.title}
          className='adjacent-card group flex items-center gap-3 rounded-xl border p-3 transition-all duration-200'>
          <i className='shrink-0 fas fa-angle-left text-gray-400 transition-colors group-hover:text-[var(--theme-color)]' />
          <div className='min-w-0 flex-1'>
            <div className='mb-0.5 text-xs text-[var(--hexo-color-text-secondary)]'>
              {locale.COMMON.PREV_POST}
            </div>
            <div className='line-clamp-2 text-sm font-medium text-[var(--hexo-color-title)] dark:text-gray-100'>
              {prev.title}
            </div>
          </div>
          <div className='h-16 w-28 shrink-0 overflow-hidden rounded-lg'>
            <LazyImage
              src={cover(prev)}
              alt={prev.title}
              title={prev.title}
              className='h-full w-full object-cover object-center'
            />
          </div>
        </SmartLink>
      ) : (
        <div className='hidden md:block' />
      )}

      {next ? (
        <SmartLink
          href={href(next)}
          title={next.title}
          className='adjacent-card group flex items-center gap-3 rounded-xl border p-3 transition-all duration-200 md:justify-end'>
          <div className='h-16 w-28 shrink-0 overflow-hidden rounded-lg'>
            <LazyImage
              src={cover(next)}
              alt={next.title}
              title={next.title}
              className='h-full w-full object-cover object-center'
            />
          </div>
          <div className='min-w-0 flex-1 text-right'>
            <div className='mb-0.5 text-xs text-[var(--hexo-color-text-secondary)]'>
              {locale.COMMON.NEXT_POST}
            </div>
            <div className='line-clamp-2 text-sm font-medium text-[var(--hexo-color-title)] dark:text-gray-100'>
              {next.title}
            </div>
          </div>
          <i className='shrink-0 fas fa-angle-right text-gray-400 transition-colors group-hover:text-[var(--theme-color)]' />
        </SmartLink>
      ) : (
        <div className='hidden md:block' />
      )}
    </section>
  )
}
