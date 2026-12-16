import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import { resolvePostProps } from '@/lib/db/SiteDataApi'
import {
  getPseudoStaticRedirect,
  isPostPublished,
  sanitizeStaticProps
} from '@/lib/utils/postPath'
import { getStaticPathsBase } from '@/lib/build/staticPaths'
import { checkSlugHasMorThanTwoSlash } from '@/lib/utils/post'
import Slug from '..'

const isStaticExport = process.env.EXPORT === 'true'

/**
 * 根据notion的slug访问页面
 * 解析三级以上目录 /article/2023/10/29/test
 * @param {*} props
 * @returns
 */
const PrefixSlug = props => {
  return <Slug {...props} />
}


export async function getStaticPaths() {
  return getStaticPathsBase({
    from: 'slug-paths',
    filterFn: row => checkSlugHasMorThanTwoSlash(row),
    mapPageToParams: row => ({
      params: {
        prefix: row.slug.split('/')[0],
        slug: row.slug.split('/')[1],
        suffix: row.slug.split('/').slice(2)
      }
    })
  })
}

/**
 * 抓取页面数据
 * @param {*} param0
 * @returns
 */
export async function getStaticProps({
  params: { prefix, slug, suffix },
  locale,
  revalidateReason
}) {

  const props = await resolvePostProps({
    prefix,
    slug,
    suffix,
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
    [prefix, slug, ...(Array.isArray(suffix) ? suffix : [])],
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
