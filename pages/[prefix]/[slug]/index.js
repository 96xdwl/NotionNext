import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import { resolvePostProps } from '@/lib/db/SiteDataApi'
import {
  getPseudoStaticRedirect,
  isPostPublished,
  sanitizeStaticProps
} from '@/lib/utils/postPath'
import Slug from '..'
import { getStaticPathsBase } from '@/lib/build/staticPaths'
import { checkSlugHasOneSlash } from '@/lib/utils/post'

const isStaticExport = process.env.EXPORT === 'true'

/**
 * 根据notion的slug访问页面
 * 解析二级目录 /article/about
 * @param {*} props
 * @returns
 */
const PrefixSlug = props => {
  return <Slug {...props} />
}

export async function getStaticPaths() {
  return getStaticPathsBase({
    from: 'slug-paths',
    filterFn: row => checkSlugHasOneSlash(row),
    mapPageToParams: row => ({
      params: {
        prefix: row.slug.split('/')[0],
        slug: row.slug.split('/')[1]
      }
    })
  })
}

export async function getStaticProps({ params: { prefix, slug }, locale, revalidateReason }) {
  const props = await resolvePostProps({
    prefix,
    slug,
    locale,
    revalidateReason,
  })

  // 未发布（Invisible/Draft）的文章不允许直访
  if (
    props.post &&
    props.post.type === 'Post' &&
    !isPostPublished(props.post)
  ) {
    return { notFound: true, revalidate: 60 }
  }

  // 同一篇文章只保留一种地址：开伪静态 → .html；关伪静态 → 无后缀
  const pseudoStaticRedirect = getPseudoStaticRedirect(
    props.post,
    [prefix, slug],
    props.NOTION_CONFIG
  )
  if (pseudoStaticRedirect) return pseudoStaticRedirect

  return {
    props: sanitizeStaticProps(props),
    revalidate: isStaticExport
      ? undefined
      : siteConfig(
        'NEXT_REVALIDATE_SECOND',
        BLOG.NEXT_REVALIDATE_SECOND,
        props.NOTION_CONFIG
      ),
    notFound: !props.post
  }
}

export default PrefixSlug
