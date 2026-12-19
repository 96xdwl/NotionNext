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

/**
 * Font Awesome 图标子集字体。
 *
 * 原字体 fa-solid-900.woff2 147KB + fa-brands-400.woff2 107KB，
 * 而全站实际只用到 39 个字形。这里用 pyftsubset 把用到的字形抽出来
 * （solid 70 个字形 5.5KB / brands 22 个 3.9KB），以 data URI 内联，
 * 并给子集起一个独立族名（FA Subset Solid / FA Subset Brands）。
 *
 * 为什么必须换族名：一开始直接重定义同名同权重的 @font-face，
 * 实测 Chrome 会把 all.min.css 里那个 face 也一起标成 loaded，
 * 147KB 原字体照旧下。改成独立族名 + 选择器 !important 覆盖，
 * 就没有任何地方再去要 "Font Awesome 6 Free"/900，原字体请求彻底消失。
 *
 * .far / .fa-regular（文章卡片里的文件夹、日历图标）仍用官方 regular 字体
 * （24KB，无法子集化：fontTools 解不开它的 glyf 表）；只有页面真用到 far 时才会下。
 *
 * 新增图标时：重新跑子集脚本，替换下面两段 base64 即可。
 * 原字体文件仍保留在 public/vendor/fontawesome/webfonts/。
 */
const faSubsetCss = `
@font-face{font-family:"FA Subset Solid";font-style:normal;font-weight:900;font-display:block;src:url(data:font/woff2;base64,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) format("woff2")}
@font-face{font-family:"FA Subset Brands";font-style:normal;font-weight:400;font-display:block;src:url(data:font/woff2;base64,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) format("woff2")}
.fa,.fas,.fa-solid{font-family:"FA Subset Solid"!important;font-weight:900!important}
.fab,.fa-brands{font-family:"FA Subset Brands"!important;font-weight:400!important}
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
  var bgColor = shouldBeDark ? '#${initialChromeColors.dark}' : '${initialChromeColors.light}'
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

// 异步引入样式表：先 preload，下一帧再切成 stylesheet，避免阻塞首屏绘制
const asyncStyleScript = `
requestAnimationFrame(function(){
  var l = document.getElementById('font-awesome-css')
  if (l) l.rel = 'stylesheet'
})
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

          {/* Font Awesome：CSS 异步应用；字体只用于子集（见 faSubsetCss） */}
          {BLOG.FONT_AWESOME && (
            <>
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
              {isLocalFontAwesome && (
                <style
                  id='font-awesome-subset'
                  dangerouslySetInnerHTML={{ __html: faSubsetCss }}
                />
              )}
              <script dangerouslySetInnerHTML={{ __html: asyncStyleScript }} />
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
