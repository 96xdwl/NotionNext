import { useGlobal } from '@/lib/global'
import SmartLink from '@/components/SmartLink'

/**
 * 空白博客 列表
 * @returns {JSX.Element}
 * @constructor
 */
const BlogPostListEmpty = ({ currentSearch }) => {
  const { locale } = useGlobal()
  return (
    <div className='flex w-full flex-col items-center justify-center min-h-screen mx-auto md:-mt-20 gap-4'>
      <div className='text-gray-500 dark:text-gray-300'>
        {locale.COMMON.NO_MORE} {(currentSearch && <div>{currentSearch}</div>)}
      </div>
      <SmartLink
        href='/'
        className='inline-flex items-center gap-2 rounded-xl border border-[var(--hexo-color-border)] px-5 py-2 text-sm text-[var(--hexo-color-text)] transition-colors hover:text-[var(--theme-color)]'>
        <i className='fas fa-home' />
        {locale.NAV.INDEX}
      </SmartLink>
    </div>
  )
}
export default BlogPostListEmpty
