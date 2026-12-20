import { siteConfig } from '@/lib/config'
import { useEffect } from 'react'
import { useRouter } from 'next/router'

// 页面顶部若有满幅封面（首页 hero 100vh、文章页 24rem 封面），
// 浏览器自身画的界面色（安卓 Chrome 地址栏/状态栏、PWA 标题条）应取封面底色；
// 否则浅色模式下会在纯黑封面顶上压一条 #f5f5f5 的浅灰，割出明显色差。
// _document 里的内联脚本只能拿到站点主题色，拿不到当前页顶部是什么，
// 所以这里在挂载后按真实 DOM 再校正一次。
const COVER_SELECTOR =
  'header#header, div#header, #header-cover, .header-cover'

const isOpaque = color =>
  Boolean(color) && color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)'

const syncThemeColor = () => {
  if (typeof document === 'undefined' || !document.head) return

  const meta = document.head.querySelector('meta[name="theme-color"]')
  if (!meta) return

  const rootBg = window.getComputedStyle(document.documentElement)
    .backgroundColor
  let color = isOpaque(rootBg) ? rootBg : '#ffffff'

  const cover = document.querySelector(COVER_SELECTOR)
  if (cover) {
    const rect = cover.getBoundingClientRect()
    // 只认贴着页面顶部、且足够高的封面（排除正文里的小卡片图）
    if (rect.top <= 8 && rect.height >= 200) {
      const coverBg = window.getComputedStyle(cover).backgroundColor
      color = isOpaque(coverBg) ? coverBg : '#000000'
    }
  }

  if (meta.getAttribute('content') !== color) {
    meta.setAttribute('content', color)
  }
}

const PWAInstaller = ({ NOTION_CONFIG }) => {
  const enabled = siteConfig('PWA_ENABLE', false, NOTION_CONFIG)
  const router = useRouter()
  const asPath = router?.asPath

  // 首屏与每次路由切换后校正浏览器界面色
  useEffect(() => {
    if (typeof window === 'undefined') return

    let raf1
    let raf2
    let timer

    const run = () => {
      syncThemeColor()
    }

    raf1 = window.requestAnimationFrame(() => {
      run()
      raf2 = window.requestAnimationFrame(run)
    })
    timer = window.setTimeout(run, 400)

    return () => {
      window.cancelAnimationFrame(raf1)
      window.cancelAnimationFrame(raf2)
      window.clearTimeout(timer)
    }
  }, [asPath])

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return
    }

    let cancelled = false
    let loadHandler

    if (!enabled) {
      navigator.serviceWorker
        .getRegistration('/sw.js')
        .then(registration => {
          if (!cancelled) return registration?.unregister()
        })
        .catch(() => {})

      return () => {
        cancelled = true
      }
    }

    const register = () => {
      if (cancelled) return
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
    }

    if (document.readyState === 'complete') {
      register()
    } else {
      loadHandler = register
      window.addEventListener('load', loadHandler, { once: true })
    }

    return () => {
      cancelled = true
      if (loadHandler) window.removeEventListener('load', loadHandler)
    }
  }, [enabled])

  return null
}

export default PWAInstaller
