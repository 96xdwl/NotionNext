import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useRef } from 'react'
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
 * 每个页面最多预取多少个“进入视口的链接”。
 *
 * 一页里链接很多（文章列表十几二十个），全放开等于回到旧行为；
 * 只预取首屏这几张卡就足够把点击延迟压到 0，往下滚动再遇到的新链接不再预取，
 * 交给 hover / touch 时的 intent 预取。
 */
const VIEWPORT_PREFETCH_BUDGET = 6

/**
 * 文章页只留 1 个视口预取。
 * 正文页视口里的站内 .html 链接通常是「上一篇 / 下一篇 / 相关阅读」，
 * 而每条 _next/data JSON 都把全文一起带上（实测 54KB、53KB），
 * 两个一起预取就是 100KB+ 的 idle 流量，还要跟正文 1MB 的图片抢带宽。
 * 留 1 个够覆盖最可能被点的那条，其余交给 hover / 触摸。
 */
const ARTICLE_PREFETCH_BUDGET = 1

const getViewportBudget = path =>
  /^\/article\//.test(path || '')
    ? ARTICLE_PREFETCH_BUDGET
    : VIEWPORT_PREFETCH_BUDGET

let budgetLeft = VIEWPORT_PREFETCH_BUDGET
let budgetPath = ''

/**
 * 首页那几个“大按钮”（分类入口）走独立预算：
 * 它们就 3 个、又必然会被点，点击时若才开始取数据，手机上是好几秒的白等。
 */
const IDLE_PREFETCH_BUDGET = 3
let idleBudgetLeft = IDLE_PREFETCH_BUDGET
let idleBudgetPath = ''

// 导航栏 / 侧栏的链接不参与视口预取：它们的 JSON 又大又基本不会被点
// （实测 archive 27KB、about 45KB、links 48KB），还会把预算吃光，
// 真正要点的文章卡片反而轮不到。
const SKIP_PREFETCH_AREA = 'header, nav, aside, footer'

// 视口预取只针对文章页（本站文章链接以 .html 结尾）。
// 标签 / 分类 / 归档这些页面的 JSON 不便宜（tag 17KB、archive 27KB），
// 一旦被预算占用，真正要点的文章卡就轮不到了。
const VIEWPORT_PREFETCH_HREF = /\.html(?:\?|#|$)/

/**
 * 站内链接。
 *
 * 不用 next/link 自带的“进入视口就预取”（它会把整页链接全预取，实测首页
 * 10 个 _next/data 请求 / 258KB，绠大多数根本不会点）。改成两级：
 *
 * 1) 链接进入视口（下方预留 300px）→ 空闲时预取，最多前 6 个：
 *    首屏卡片的 JSON + 路由 chunk 提前就位，点下去就是即时打开；
 * 2) 鼠标移入 / focus / 触摸时再补一次 intent 预取，覆盖滚动后才出现的链接。
 *
 * 需要完全恢复 next/link 默认行为时传 prefetch={true}。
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
  const anchorRef = useRef(null)
  // prefetch='idle'：不等 hover/触摸，进视口后空闲时就预取
  const idlePrefetch = prefetch === 'idle'

  const canPrefetch = () => {
    if (!href) return false
    if (typeof href === 'string') {
      if (href.startsWith('#') || href.startsWith('http')) return false
    }
    return true
  }

  const prefetchOnce = () => {
    try {
      router.prefetch(href)
    } catch (e) {
      // 预取失败不影响跳转
    }
  }

  const intentPrefetch = () => {
    if (prefetch === true) return
    if (!canPrefetch()) return
    prefetchOnce()
  }

  useEffect(() => {
    if (prefetch === true) return
    if (!canPrefetch()) return
    const hrefPath =
      typeof href === 'string' ? href : (href && href.pathname) || ''
    if (!idlePrefetch && !VIEWPORT_PREFETCH_HREF.test(hrefPath)) return
    const el = anchorRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    if (!idlePrefetch && el.closest(SKIP_PREFETCH_AREA)) return

    // 换页后重置预算
    if (budgetPath !== router.asPath) {
      budgetPath = router.asPath
      budgetLeft = getViewportBudget(router.asPath)
    }
    if (idlePrefetch && idleBudgetPath !== router.asPath) {
      idleBudgetPath = router.asPath
      idleBudgetLeft = IDLE_PREFETCH_BUDGET
    }

    let done = false
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (done || !entry.isIntersecting) return
          done = true
          observer.disconnect()
          if (idlePrefetch) {
            if (idleBudgetLeft <= 0) return
            idleBudgetLeft -= 1
          } else {
            if (budgetLeft <= 0) return
            budgetLeft -= 1
          }
          const run = () => prefetchOnce()
          if (typeof window !== 'undefined' && window.requestIdleCallback) {
            window.requestIdleCallback(run, { timeout: 2000 })
          } else {
            setTimeout(run, 200)
          }
        })
      },
      { rootMargin: '300px 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [href, prefetch, router.asPath])

  return (
    <Link
      ref={anchorRef}
      href={href}
      prefetch={prefetch === true}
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
