import Link from 'next/link'
import { useRouter } from 'next/router'
import { siteConfig } from '@/lib/config'

// 过滤 <a> 标签不能识别的 props
const filterDOMProps = props => {
  const {
    passHref,
    legacyBehavior,
    placeholderSrc,
    fallbackSrc,
    ...rest
  } = props
  return rest
}

// 过滤不应该透传给 next/link 的非链接属性
const filterLinkProps = props => {
  const {
    placeholderSrc,
    fallbackSrc,
    src,
    alt,
    width,
    height,
    loading,
    decoding,
    onLoad,
    onError,
    ...rest
  } = props
  return rest
}

const SmartLink = ({ href, children, ...rest }) => {
  const LINK = siteConfig('LINK')

  // 获取 URL 字符串用于判断是否是外链
  let urlString = ''

  if (typeof href === 'string') {
    urlString = href
  } else if (
    typeof href === 'object' &&
    href !== null &&
    typeof href.pathname === 'string'
  ) {
    urlString = href.pathname
  }

  const isExternal = urlString.startsWith('http') && !urlString.startsWith(LINK)

  const getPersistedQuery = () => {
    if (typeof window === 'undefined') return {}
    const queryString = window.location.search?.slice(1) || ''
    const params = new URLSearchParams(queryString)
    const preserved = {}
    for (const [key, value] of params.entries()) {
      if (value !== '') preserved[key] = value
    }
    return preserved
  }

  const mergePreservedQueryForStringHref = value => {
    if (typeof value !== 'string' || !value || value.startsWith('#')) return value
    const preservedQuery = getPersistedQuery()
    if (Object.keys(preservedQuery).length === 0) return value

    const isAbsolute = value.startsWith('http://') || value.startsWith('https://')
    const url = new URL(value, LINK)
    Object.entries(preservedQuery).forEach(([key, paramValue]) => {
      if (!url.searchParams.has(key)) {
        url.searchParams.set(key, paramValue)
      }
    })

    if (isAbsolute) return url.toString()
    return `${url.pathname}${url.search}${url.hash}`
  }

  const mergePreservedQueryForObjectHref = value => {
    if (!value || typeof value !== 'object') return value
    const preservedQuery = getPersistedQuery()
    if (Object.keys(preservedQuery).length === 0) return value
    return {
      ...value,
      query: {
        ...preservedQuery,
        ...(value.query || {})
      }
    }
  }

  if (isExternal) {
    // 对于外部链接，必须是 string 类型
    const externalUrl =
      typeof href === 'string' ? href : new URL(href.pathname, LINK).toString()

    return (
      <a
        href={externalUrl}
        target='_blank'
        rel='noopener noreferrer'
        {...filterDOMProps(rest)}>
        {children}
      </a>
    )
  }

  // 站内链接原样透传：伪静态 .html 已在数据层只对 type=Post 添加，
  // 这里再统一补会把 /links、/archive 这类页面也变成 .html
  const mergedHref =
    typeof href === 'string'
      ? mergePreservedQueryForStringHref(href)
      : mergePreservedQueryForObjectHref(href)

  return (
    <InternalLink href={mergedHref} {...filterLinkProps(rest)}>
      {children}
    </InternalLink>
  )
}

/**
 * 站内链接。
 *
 * 默认关闭 Next 的“进入视口就预取”：首屏会一口气拉十来个 _next/data/*.json
 * （实测首页 10 个请求 / 258KB，包含 links、about、每篇文章），用户大多根本不会点，
 * 移动端流量纯属白烧。改成 hover / focus / touch 时才预取，点下去的体验基本不变。
 * 个别场景确实需要提前预取时，传 prefetch={true} 即可恢复默认行为。
 */
const InternalLink = ({
  href,
  prefetch,
  onMouseEnter,
  onFocus,
  onTouchStart,
  children,
  ...rest
}) => {
  const router = useRouter()

  const intentPrefetch = () => {
    if (prefetch === true) return
    if (!href) return
    if (typeof href === 'string') {
      if (href.startsWith('#') || href.startsWith('http')) return
    }
    try {
      router.prefetch(href)
    } catch (e) {
      // 预取失败不影响跳转
    }
  }

  return (
    <Link
      href={href}
      prefetch={prefetch ?? false}
      onMouseEnter={e => {
        intentPrefetch()
        onMouseEnter?.(e)
      }}
      onFocus={e => {
        intentPrefetch()
        onFocus?.(e)
      }}
      onTouchStart={e => {
        intentPrefetch()
        onTouchStart?.(e)
      }}
      {...rest}>
      {children}
    </Link>
  )
}

export default SmartLink
