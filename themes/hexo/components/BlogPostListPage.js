import { useEffect, useState } from 'react'
import { siteConfig } from '@/lib/config'
import { useGlobal } from '@/lib/global'
import BlogPostCard from './BlogPostCard'
import BlogPostListEmpty from './BlogPostListEmpty'
import PaginationNumber from './PaginationNumber'

/**
 * 文章列表分页表格
 *
 * 方案 4（边缘静态外壳 + 客户端补数据）：首页 HTML 由边缘静态副本直出，
 * 构建时的列表可能落后。仅当 props.staticSnapshot 为 true（说明该 HTML 来自静态副本）时，
 * 挂载后请求 /api/home-list 用运行时数据覆盖列表，因此发新文章不需要重新部署。
 * 函数渲染的页面不带该标记，行为与原来完全一致。
 *
 * @param page 当前页
 * @param posts 所有文章
 * @param postCount 文章总数
 * @returns {JSX.Element}
 * @constructor
 */
const BlogPostListPage = ({
  page = 1,
  posts = [],
  postCount,
  siteInfo,
  staticSnapshot
}) => {
  const { NOTION_CONFIG } = useGlobal()
  const [livePosts, setLivePosts] = useState(null)
  const [liveCount, setLiveCount] = useState(null)

  useEffect(() => {
    if (!staticSnapshot) return undefined
    let active = true
    fetch('/api/home-list')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!active || !data || data.ok !== true) return
        if (Array.isArray(data.posts)) setLivePosts(data.posts)
        if (typeof data.postCount === 'number') setLiveCount(data.postCount)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [staticSnapshot])

  const list = livePosts || posts
  const total = typeof liveCount === 'number' ? liveCount : postCount
  const POSTS_PER_PAGE = siteConfig('POSTS_PER_PAGE', null, NOTION_CONFIG)
  const totalPage = Math.ceil(total / POSTS_PER_PAGE)
  const showPagination = total >= POSTS_PER_PAGE

  if (!list || list.length === 0 || page > totalPage) {
    return <BlogPostListEmpty />
  } else {
    return (
      <div id='container' className='w-full'>
        {/* 文章列表 */}
        <div className='space-y-6 px-2'>
          {list.map((post, index) => (
            <BlogPostCard
              index={index}
              key={post.id}
              post={post}
              siteInfo={siteInfo}
            />
          ))}
        </div>
        {showPagination && (
          <PaginationNumber page={page} totalPage={totalPage} />
        )}
      </div>
    )
  }
}

export default BlogPostListPage
