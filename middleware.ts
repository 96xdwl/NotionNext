import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { checkStrIsNotionId, getLastPartOfUrl } from '@/lib/utils'
import { idToUuid } from 'notion-utils'
import BLOG from './blog.config'

/**
 * Clerk 身份验证中间件
 */
export const config = {
  // 白名单：只放行静态资源，.html 路径必须进中间件（伪静态唯一化靠它做 308）
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:png|jpg|jpeg|gif|svg|webp|avif|ico|css|js|mjs|map|json|xml|txt|woff|woff2|ttf|otf|eot|mp4|webm|pdf)$).*)'
  ]
}

// 限制登录访问的路由
const isTenantRoute = createRouteMatcher([
  '/user/organization-selector(.*)',
  '/user/orgid/(.*)',
  '/dashboard',
  '/dashboard/(.*)'
])

// 限制权限访问的路由
const isTenantAdminRoute = createRouteMatcher([
  '/admin/(.*)/memberships',
  '/admin/(.*)/domain'
])

/**
 * 伪静态唯一化（只作用于文章路由，保留 query，用 308）
 * - 开伪静态：文章只能用 .html，不带后缀 → 308 到 .html
 * - 关伪静态：文章只能用无后缀，带 .html → 308 到无后缀
 * - 页面/分类/标签/归档等非文章路由不参与
 * - 文章清单由 /api/post-paths 提供；拿不到清单时不做任何跳转（交给页面内兜底）
 */
const POST_PATHS_TTL_MS = 60_000
const pseudoStaticCache: {
  at: number
  ok: boolean
  enabled: boolean
  posts: Set<string>
} = { at: 0, ok: false, enabled: false, posts: new Set<string>() }

function toComparablePath(value: string): string {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const cutIndex = raw.search(/[?#]/)
  const withoutQuery = cutIndex === -1 ? raw : raw.slice(0, cutIndex)
  if (!withoutQuery.startsWith('/')) return ''
  const normalized = withoutQuery.replace(/\.html$/i, '').replace(/\/+$/, '')
  return normalized === '/' ? '' : normalized
}

async function loadPostPaths(origin: string) {
  // 成功或失败都按 TTL 记录，失败时 60s 内不再重试接口
  const isFresh =
    pseudoStaticCache.at > 0 &&
    Date.now() - pseudoStaticCache.at < POST_PATHS_TTL_MS
  if (isFresh) {
    return pseudoStaticCache
  }
  try {
    const response = await fetch(`${origin}/api/post-paths`, {
      cache: 'no-store'
    })
    if (!response.ok) {
      throw new Error(`status ${response.status}`)
    }
    const data: any = await response.json()
    if (data?.ok === true) {
      const rawPosts: string[] = Array.isArray(data.posts) ? data.posts : []
      pseudoStaticCache.ok = true
      pseudoStaticCache.enabled = !!data.enabled
      pseudoStaticCache.posts = new Set<string>(
        rawPosts.map(item => toComparablePath(item)).filter(Boolean)
      )
      pseudoStaticCache.at = Date.now()
    }
  } catch (err) {
    // 失败也记时间，避免每个请求都重试一次接口（60s 后再试）
    pseudoStaticCache.at = Date.now()
    console.error('[pseudo-static] load post paths failed', err)
  }
  return pseudoStaticCache
}

async function resolvePseudoStaticRedirect(req: NextRequest) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return null
  }
  const { pathname, search, origin } = req.nextUrl
  // 内部接口与构建资源不参与，同时也防止内部请求递归
  if (!pathname || pathname.startsWith('/api') || pathname.startsWith('/_next')) {
    return null
  }
  // 自托管时可指定容器内部地址，避免绕回 CDN（如 http://127.0.0.1:3000）
  const apiOrigin = process.env.INTERNAL_API_ORIGIN || origin
  const state = await loadPostPaths(apiOrigin)
  if (!state.ok) {
    return null
  }
  const comparable = toComparablePath(pathname)
  if (!comparable || !state.posts.has(comparable)) {
    // 限定文章路由：页面/系统路由不动
    return null
  }
  const canonicalPath = state.enabled ? `${comparable}.html` : comparable
  const currentPath = pathname.replace(/\/+$/, '')
  if (currentPath === canonicalPath) {
    return null
  }
  const redirectUrl = req.nextUrl.clone()
  redirectUrl.pathname = canonicalPath
  redirectUrl.search = search
  console.log(`[pseudo-static] 308 ${pathname} -> ${canonicalPath}`)
  return NextResponse.redirect(redirectUrl, 308)
}

/**
 * 没有配置权限相关功能的返回
 * @param req
 * @param ev
 * @returns
 */
// eslint-disable-next-line @typescript-eslint/require-await, @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
const noAuthMiddleware = async (req: NextRequest, ev: any) => {
  // 如果没有配置 Clerk 相关环境变量，返回一个默认响应或者继续处理请求
  if (BLOG['UUID_REDIRECT']) {
    let redirectJson: Record<string, string> = {}
    try {
      const response = await fetch(`${req.nextUrl.origin}/redirect.json`)
      if (response.ok) {
        redirectJson = (await response.json()) as Record<string, string>
      }
    } catch (err) {
      console.error('Error fetching static file:', err)
    }
    let lastPart = getLastPartOfUrl(req.nextUrl.pathname) as string
    if (checkStrIsNotionId(lastPart)) {
      lastPart = idToUuid(lastPart)
    }
    if (lastPart && redirectJson[lastPart]) {
      const redirectToUrl = req.nextUrl.clone()
      redirectToUrl.pathname = '/' + redirectJson[lastPart]
      console.log(
        `redirect from ${req.nextUrl.pathname} to ${redirectToUrl.pathname}`
      )
      return NextResponse.redirect(redirectToUrl, 308)
    }
  }
  return NextResponse.next()
}
/**
 * 鉴权中间件
 */
const authMiddleware = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  ? clerkMiddleware((auth, req) => {
      const { userId } = auth()
      // 处理 /dashboard 路由的登录保护
      if (isTenantRoute(req)) {
        if (!userId) {
          // 用户未登录，重定向到 /sign-in
          const url = new URL('/sign-in', req.url)
          url.searchParams.set('redirectTo', req.url) // 保存重定向目标
          return NextResponse.redirect(url)
        }
      }

      // 处理管理员相关权限保护
      if (isTenantAdminRoute(req)) {
        auth().protect(has => {
          return (
            has({ permission: 'org:sys_memberships:manage' }) ||
            has({ permission: 'org:sys_domains_manage' })
          )
        })
      }

      // 默认继续处理请求
      return NextResponse.next()
    })
  : noAuthMiddleware

// 先做伪静态唯一化 308，再进鉴权/默认逻辑
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const withPseudoStatic = (handler: any) => async (req: NextRequest, ev: any) => {
  const pseudoStaticResponse = await resolvePseudoStaticRedirect(req)
  if (pseudoStaticResponse) {
    return pseudoStaticResponse
  }
  return handler(req, ev)
}

export default withPseudoStatic(authMiddleware)
