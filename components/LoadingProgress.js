import { useRouter } from 'next/router'
import { useEffect } from 'react'

/**
 * 加载进度条（自包含实现）
 *
 * 原实现从第三方 CDN（cdnjs.snrat.com）加载 NProgress，并存在一个闭包缺陷：
 * 事件处理函数捕获的是首次渲染时的 state（null），导致 routeChangeStart 里的
 * NProgress?.start() 永远被空值短路，进度条从未真正出现。
 * 另外 window.NProgress.settings.minimun 拼写错误（应为 minimum），也不会生效。
 *
 * 这里改为自包含实现：不依赖任何外部脚本/样式，直接注入一小段 CSS 与一个 div，
 * 在路由切换时用 width 过渡模拟进度。顺带消除这两个跳转资源带来的跨站请求
 * （以及控制台里的 referrer 信息提示），也不再有第三方 CDN 可用性风险。
 *
 * 开关沿用 ENABLE_NPROGRSS（Notion 配置表），由 components/ExternalPlugins.js 控制挂载。
 */

const STYLE_ID = 'nprogress-style'
const BAR_ID = 'nprogress'

const STYLE_TEXT = [
  '#nprogress{pointer-events:none}',
  '#nprogress .bar{position:fixed;z-index:9999;top:0;left:0;width:0;height:2px;',
  'background:var(--theme-color, #928CEE);opacity:0;',
  'transition:width 0.2s ease, opacity 0.2s ease}',
  '#nprogress .bar .peg{display:block;position:absolute;right:0;top:0;width:100px;height:2px;',
  'box-shadow:0 0 10px var(--theme-color, #928CEE), 0 0 5px var(--theme-color, #928CEE);',
  'transform:rotate(3deg) translate(0px, -1px)}'
].join('')

let barEl = null
let holdTimer = null
let fadeTimer = null

function ensureStyle() {
  if (typeof document === 'undefined') return
  if (document.getElementById(STYLE_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = STYLE_TEXT
  document.head.appendChild(style)
}

function ensureBar() {
  if (typeof document === 'undefined') return null
  if (barEl && document.body && document.body.contains(barEl)) return barEl
  const holder = document.createElement('div')
  holder.id = BAR_ID
  const bar = document.createElement('div')
  bar.className = 'bar'
  const peg = document.createElement('div')
  peg.className = 'peg'
  bar.appendChild(peg)
  holder.appendChild(bar)
  document.body.appendChild(holder)
  barEl = bar
  return barEl
}

function barStart() {
  const bar = ensureBar()
  if (!bar) return
  clearTimeout(holdTimer)
  clearTimeout(fadeTimer)
  bar.style.transition = 'none'
  bar.style.opacity = '1'
  bar.style.width = '0%'
  requestAnimationFrame(function () {
    bar.style.transition = 'width 0.6s ease'
    bar.style.width = '65%'
  })
  holdTimer = setTimeout(function () {
    if (!barEl) return
    barEl.style.transition = 'width 1.2s ease'
    barEl.style.width = '85%'
  }, 600)
}

function barDone() {
  if (!barEl) return
  clearTimeout(holdTimer)
  barEl.style.transition = 'width 0.2s ease'
  barEl.style.width = '100%'
  fadeTimer = setTimeout(function () {
    if (!barEl) return
    barEl.style.transition = 'opacity 0.25s ease'
    barEl.style.opacity = '0'
    setTimeout(function () {
      if (barEl) barEl.style.width = '0%'
    }, 260)
  }, 220)
}

export default function LoadingProgress() {
  const router = useRouter()

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    ensureStyle()
    ensureBar()
    router.events.on('routeChangeStart', barStart)
    router.events.on('routeChangeComplete', barDone)
    router.events.on('routeChangeError', barDone)
    return () => {
      router.events.off('routeChangeStart', barStart)
      router.events.off('routeChangeComplete', barDone)
      router.events.off('routeChangeError', barDone)
    }
  }, [router])

  return null
}
