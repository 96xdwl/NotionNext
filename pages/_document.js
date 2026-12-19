// eslint-disable-next-line @next/next/no-document-import-in-page
import BLOG from '@/blog.config'
import { resolvePwaThemeColors } from '@/lib/pwa'
import Document, { Head, Html, Main, NextScript } from 'next/document'

const isLocalFontAwesome = BLOG.FONT_AWESOME?.startsWith(
  '/vendor/fontawesome/'
)

const initialChromeColors = resolvePwaThemeColors({
  themeId: BLOG.THEME,
  notionConfig: BLOG,
  fallbackLight: '#ffffff',
  fallbackDark: BLOG.BACKGROUND_DARK || '#000000'
})

/**
 * 首屏关键 CSS。
 * 外部 Tailwind 样式表晚到时，浏览器会先用“裸 HTML”布局一次，
 * 造成首屏 hero / 顶部导航 / 文章卡片的几何跳变（CLS）。
 * 这里把首屏元素的最终几何用 ID 选择器内联，样式表到达前后布局一致。
 *
 * 注意：首页 hero 是 <header id="header">（高 100vh），
 * 文章页封面是 <div id="header">（高 24rem = 384px，Tailwind 的 h-96）。
 * 两者 id 同名，这里的规则必须带上标签名分开写，
 * 否则首页的 100vh 会把文章页封面也拉成满屏、正文被挤到折叠线以下。
 */
const criticalCss = `
html{background:#fff}
body{margin:0;padding:0;background:#fff;color:#1f2937;-webkit-font-smoothing:antialiased}
img{max-width:100%}
#top-nav,#sticky-nav{position:fixed;left:0;top:0;width:100%;width:100%;z-index:20}
#search-drawer-wrapper{display:none}
header#header{position:relative;width:100%;height:100vh;min-height:100vh;overflow:hidden;background:#000}
header#header>div{position:absolute;left:0;bottom:0;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff}
header#header img{width:100%;height:100vh;object-fit:cover;object-position:center}
div#header{position:relative;width:100%;height:24rem;overflow:hidden;background:#000}
div#header>img{position:absolute;top:0;left:0;width:100%;height:24rem;object-fit:cover;object-position:center}
div#header>header#article-header-cover{position:absolute;top:0;left:0;width:100%;height:24rem;padding:2.5rem 0;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center}
main#wrapper{position:relative;width:100%;min-height:100vh}
#blog-post-card{overflow:hidden;border-radius:0.75rem}
#blog-post-card img{width:100%;height:14rem;object-fit:cover;object-position:center}
#__next>[id^="theme-"]~[id^="theme-"]{display:none!important}
`

// 预先设置深色模式的脚本内容
const darkModeScript = `
(function() {
  var darkMode = null
  try {
    darkMode = localStorage.getItem('darkMode')
  } catch (e) {}

  var prefersDark =
    window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches

  var defaultAppearance = '${BLOG.APPEARANCE || 'auto'}'

  var shouldBeDark = darkMode === 'true' || darkMode === 'dark'

  if (darkMode === null) {
    if (defaultAppearance === 'dark') {
      shouldBeDark = true
    } else if (defaultAppearance === 'auto') {
      // 检查是否在深色模式时间范围内
      var date = new Date()
      var hours = date.getHours()
      var darkTimeStart = ${BLOG.APPEARANCE_DARK_TIME ? BLOG.APPEARANCE_DARK_TIME[0] : 18}
      var darkTimeEnd = ${BLOG.APPEARANCE_DARK_TIME ? BLOG.APPEARANCE_DARK_TIME[1] : 6}

      shouldBeDark = prefersDark || (hours >= darkTimeStart || hours < darkTimeEnd)
    }
  }

  var mode = shouldBeDark ? 'dark' : 'light'
  var bgColor = shouldBeDark ? '${initialChromeColors.dark}' : '${initialChromeColors.light}'
  var root = document.documentElement

  // 立即设置 html 元素的类与色板，防止首屏白闪
  root.classList.remove(shouldBeDark ? 'light' : 'dark')
  root.classList.add(mode)
  root.style.colorScheme = mode
  root.style.backgroundColor = bgColor

  var syncHeadMeta = function(name, content) {
    if (!document.head) return
    var meta = document.head.querySelector('meta[name="' + name + '"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('name', name)
      document.head.appendChild(meta)
    }
    if (meta.hasAttribute('media')) {
      meta.removeAttribute('media')
    }
    meta.setAttribute('content', content)
  }

  syncHeadMeta('theme-color', bgColor)
  syncHeadMeta('color-scheme', mode)
})()
`

class MyDocument extends Document {
  static async getInitialProps(ctx) {
    const initialProps = await Document.getInitialProps(ctx)
    return { ...initialProps }
  }

  render() {
    return (
      <Html lang={BLOG.LANG}>
        <Head>
          {/* 首屏关键 CSS：先于外部样式表生效，避免首屏布局跳变 */}
          <style
            id='critical-css'
            dangerouslySetInnerHTML={{ __html: criticalCss }}
          />

          <link rel='preconnect' href='https://images.unsplash.com' />
          <link rel='dns-prefetch' href='//images.unsplash.com' />

          {/* 预加载字体 */}
          {BLOG.FONT_AWESOME && (
            <>
              {isLocalFontAwesome && (
                <>
                  <link
                    rel='preload'
                    href='/vendor/fontawesome/webfonts/fa-solid-900.woff2'
                    as='font'
                    type='font/woff2'
                    crossOrigin='anonymous'
                  />
                  <link
                    rel='preload'
                    href='/vendor/fontawesome/webfonts/fa-regular-400.woff2'
                    as='font'
                    type='font/woff2'
                    crossOrigin='anonymous'
                  />
                  {/* fa-brands 字体约 110KB，本主题未使用品牌图标，不再预加载 */}
                </>
              )}
              <style
                dangerouslySetInnerHTML={{
                  __html:
                    '.fa,.fas,.far,.fab,.fa-solid,.fa-regular,.fa-brands{display:inline-flex;width:1.25em;min-width:1.25em;height:1em;align-items:center;justify-content:center;text-align:center;line-height:1}'
                }}
              />
              <link
                id='font-awesome-css'
                rel='preload'
                as='style'
                href={BLOG.FONT_AWESOME}
              />
              <script
                dangerouslySetInnerHTML={{
                  __html:
                    "requestAnimationFrame(function(){var l=document.getElementById('font-awesome-css');if(l)l.rel='stylesheet'})"
                }}
              />
              <noscript>
                <link rel='stylesheet' href={BLOG.FONT_AWESOME} />
              </noscript>
            </>
          )}

          {/* 预先设置深色模式，避免闪烁 */}
          <script dangerouslySetInnerHTML={{ __html: darkModeScript }} />
        </Head>

        <body>
          <Main />
          <NextScript />
        </body>
      </Html>
    )
  }
}

export default MyDocument
