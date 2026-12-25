// import '@/styles/animate.css' // @see https://animate.style/
import '@/styles/globals.css'
import '@/styles/utility-patterns.css'

// core styles shared by all of react-notion-x (required)
import 'react-notion-x/src/styles.css' // 原版的react-notion-x
import '@/styles/notion.css' //  重写部分notion样式

import useAdjustStyle from '@/hooks/useAdjustStyle'
import { GlobalContextProvider } from '@/lib/global'
import { getBaseLayoutByTheme } from '@/themes/theme'
import { useRouter } from 'next/router'
import { useEffect, useMemo } from 'react'
import TanglyMatrixBar from '@/components/TanglyMatrixBar'
import Preloader from '@/components/Preloader'
import { getQueryParam } from '../lib/utils'
import ErrorHandler from '@/lib/utils/errorHandler'
import { resolveDailyCover } from '@/lib/utils/dailyCover'

// 各种扩展插件 这个要阻塞引入
import BLOG from '@/blog.config'
import ExternalPlugins from '@/components/ExternalPlugins'
import PWAInstaller from '@/components/PWAInstaller'
import SEO from '@/components/SEO'
import { zhCN } from '@clerk/localizations'
import dynamic from 'next/dynamic'
// import { ClerkProvider } from '@clerk/nextjs'
const ClerkProvider = dynamic(() =>
  import('@clerk/nextjs').then(m => m.ClerkProvider)
)
const AppErrorBoundary = ErrorHandler.createErrorBoundary(
  <div style={{ padding: '2rem', textAlign: 'center', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
    <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Something went wrong</h1>
    <p style={{ color: '#666', marginBottom: '1.5rem' }}>An unexpected error occurred. Please refresh the page.</p>
    <button onClick={() => window.location.reload()} style={{ padding: '0.5rem 1.5rem', cursor: 'pointer', border: '1px solid #ccc', borderRadius: '4px', background: 'transparent' }}>Refresh</button>
  </div>
)

/**
 * App挂载DOM 入口文件
 * @param {*} param0
 * @returns
 */
const MyApp = ({ Component, pageProps }) => {
  // 一些可能出现 bug 的样式，可以统一放入该钩子进行调整
  useAdjustStyle()

  const route = useRouter()
  const rawQueryTheme = getQueryParam(route.asPath, 'theme')
  const themeSwitchCfg =
    pageProps?.NOTION_CONFIG?.THEME_SWITCH ?? BLOG.THEME_SWITCH ?? false
  const allowThemeQuery =
    (themeSwitchCfg === true || themeSwitchCfg === 'true') &&
    !process.env.NEXT_PUBLIC_SITE_MODE
  const queryTheme = allowThemeQuery ? rawQueryTheme : null
  const notionTheme = pageProps?.NOTION_CONFIG?.THEME
  const configTheme = BLOG.THEME
  const theme = useMemo(() => {
    return queryTheme || notionTheme || configTheme
  }, [queryTheme, notionTheme, configTheme])

  useEffect(() => {
    const source = queryTheme
      ? 'url:theme'
      : notionTheme
        ? 'notion:config'
        : 'blog/env:config'
    console.log(
      '[ThemeResolver][runtime-final]',
      JSON.stringify(
        {
          note: 'This is the final theme used for rendering.',
          configTheme,
          notionTheme: notionTheme || null,
          queryTheme: queryTheme || null,
          finalTheme: theme,
          source
        },
        null,
        2
      )
    )
  }, [configTheme, notionTheme, queryTheme, theme])

  /**
   * 整体布局
   *
   * 这里直接算出主题的 BaseLayout 组件并渲染，不再用一个 useCallback 包出来的
   * 中间组件去转一手——中间组件的函数身份一旦变化，React 会认为“换了组件类型”，
   * 于是把整棵树（含 hero）卸载重建，首屏会出现两份主题 DOM 并被计入 CLS。
   * getBaseLayoutByTheme 内部已按主题缓存 dynamic 组件，因此这里是稳定引用。
   */
  const BaseLayout = useMemo(() => getBaseLayoutByTheme(theme), [theme])

  /**
   * 每日封面：在 App 层统一改写 siteInfo.pageCover，
   * 所有主题（hexo / heo / matery / fuwari / next …）的 hero 都读这个字段，
   * 因此换主题不用再逐个改 Hero 组件。
   *
   * 唯一配置入口是 HOME_BANNER_IMAGE（见 lib/utils/dailyCover.js）：
   * 填普通图片地址就是固定封面，填带 {ymd} 的模板就是每日换图，留空则维持原样。
   */
  const viewProps = useMemo(() => {
    const dailyCover = resolveDailyCover(pageProps?.NOTION_CONFIG)
    if (!dailyCover) {
      return pageProps
    }
    const siteInfo = pageProps?.siteInfo || {}
    // 原封面留作加载失败时的兜底；若它本身还是没实例化的模板（含 { ），就别拿来兜底
    const rawFallback = siteInfo.pageCover
    const pageCoverFallback =
      typeof rawFallback === 'string' && !rawFallback.includes('{')
        ? rawFallback
        : ''
    return {
      ...pageProps,
      siteInfo: {
        ...siteInfo,
        pageCover: dailyCover,
        pageCoverFallback
      },
      NOTION_CONFIG: {
        ...pageProps?.NOTION_CONFIG,
        HOME_BANNER_IMAGE: dailyCover
      }
    }
  }, [pageProps])

  const enableClerk = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  const showMatrixBar =
    process.env.NEXT_PUBLIC_TANGLY_MATRIX_BAR === 'true' ||
    ['blog', 'seo', 'starter'].includes(process.env.NEXT_PUBLIC_SITE_MODE) ||
    pageProps?.NOTION_CONFIG?.TANGLY_MATRIX_BAR === true ||
    pageProps?.NOTION_CONFIG?.TANGLY_MATRIX_BAR === 'true'
  const isCustomCommercialShell =
    ['seo', 'starter'].includes(process.env.NEXT_PUBLIC_SITE_MODE) &&
    (route.route === '/' ||
      route.route?.startsWith('/playbook') ||
      route.route?.startsWith('/orders'))
  const shouldWrapClerk = Boolean(enableClerk && !isCustomCommercialShell)

  const content = (
    <AppErrorBoundary>
      <GlobalContextProvider {...viewProps} clerkEnabled={shouldWrapClerk}>
        {isCustomCommercialShell ? (
          <>
            <SEO {...viewProps} />
            <Component {...viewProps} />
          </>
        ) : (
          <BaseLayout {...viewProps}>
            <SEO {...viewProps} />
            <Component {...viewProps} />
          </BaseLayout>
        )}
        <PWAInstaller NOTION_CONFIG={pageProps?.NOTION_CONFIG} />
        <ExternalPlugins {...viewProps} />
      </GlobalContextProvider>
    </AppErrorBoundary>
  )
  return (
    <>
      {!isCustomCommercialShell && (
        <Preloader avatar={viewProps?.siteInfo?.icon} />
      )}
      {showMatrixBar && !isCustomCommercialShell && <TanglyMatrixBar />}
      {shouldWrapClerk ? (
        <ClerkProvider localization={zhCN}>{content}</ClerkProvider>
      ) : (
        content
      )}
    </>
  )
}

export default MyApp
