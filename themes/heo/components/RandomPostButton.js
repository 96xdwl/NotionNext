import { siteConfig } from '@/lib/config'
import { useGlobal } from '@/lib/global'
import { useRouter } from 'next/router'

/**
 * 取文章站内路径：优先 href（含分类前缀与 .html），没有 href 才退回 slug
 */
function postHref(post) {
  const href = (post?.href ?? '').toString().trim()
  if (href) {
    return href.startsWith('/') ? href : `/${href}`
  }
  const slug = (post?.slug ?? '').toString().trim()
  return slug ? `/${slug}` : '/'
}

/**
 * 随机跳转到一个文章
 */
export default function RandomPostButton(props) {
  const { latestPosts } = props
  const router = useRouter()
  const { locale } = useGlobal()
  /**
   * 随机跳转文章
   */
  function handleClick() {
    const randomIndex = Math.floor(Math.random() * latestPosts.length)
    const randomPost = latestPosts[randomIndex]
    router.push(postHref(randomPost))
  }

  return (
        <div title={locale.MENU.WALK_AROUND} className='cursor-pointer hover:bg-black hover:bg-opacity-10 rounded-full w-10 h-10 flex justify-center items-center duration-200 transition-all' onClick={handleClick}>
            <i className="fa-solid fa-podcast"></i>
        </div>
  )
}
