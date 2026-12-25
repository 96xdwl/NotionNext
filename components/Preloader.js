'use client'

import { useEffect, useState } from 'react'
import BLOG from '@/blog.config'

/**
 * 首屏头像加载遮罩
 * 对标 blog.lusyoe.com：全屏遮罩 + 居中圆形头像 + 右下角在线绿点，
 * 页面加载完成后淡出；10 秒兜底强制关闭；点击遮罩可手动关闭。
 *
 * 只在整站首次打开（完整加载）时出现，客户端路由切换不会重复弹出。
 */
const FALLBACK_AVATAR = BLOG.BLOG_FAVICON

const preloaderCss = `
#loading-box{position:fixed;inset:0;z-index:1001;display:flex;align-items:center;justify-content:center;user-select:none;background:#fff;transition:opacity .2s ease,visibility .2s ease}
#loading-box.loaded{opacity:0;visibility:hidden;pointer-events:none}
#loading-box .loading-avatar{position:relative;display:flex;align-items:center;justify-content:center}
#loading-box .loading-img{width:100px;height:100px;border-radius:50%;border:4px solid #f0f0f2;object-fit:cover;animation:nn-loading-action 1.2s ease-in-out infinite alternate}
#loading-box .loading-image-dot{width:30px;height:30px;background:#6bdf8f;position:absolute;right:-2px;bottom:-2px;border-radius:50%;border:6px solid #fff}
@keyframes nn-loading-action{0%{opacity:1}100%{opacity:.4}}
html.dark #loading-box{background:#000}
html.dark #loading-box .loading-image-dot{border-color:#000}
`

export default function Preloader({ avatar }) {
  const [loaded, setLoaded] = useState(false)
  const avatarUrl = avatar || FALLBACK_AVATAR

  useEffect(() => {
    let closed = false
    const end = () => {
      if (!closed) setLoaded(true)
    }

    const scheduleEnd = () => {
      // load 之后再让一帧，避免遮罩撤掉时页面还是未绘制的裸 HTML
      setTimeout(end, 200)
    }

    if (typeof window === 'undefined') return
    if (document.readyState === 'complete') {
      requestAnimationFrame(scheduleEnd)
    } else {
      window.addEventListener('load', scheduleEnd, { once: true })
    }

    // 兜底：极端慢网 / 资源卡住时也不能让遮罩一直挡住页面
    const fallbackTimer = setTimeout(end, 10000)

    return () => {
      closed = true
      clearTimeout(fallbackTimer)
      window.removeEventListener('load', scheduleEnd)
    }
  }, [])

  if (loaded) return null

  return (
    <div
      id='loading-box'
      role='status'
      aria-label='页面加载中'
      onClick={() => setLoaded(true)}>
      <style dangerouslySetInnerHTML={{ __html: preloaderCss }} />
      <div className='loading-avatar'>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className='loading-img'
          alt={BLOG.AUTHOR}
          src={avatarUrl}
          loading='eager'
          decoding='async'
        />
        <div className='loading-image-dot' />
      </div>
    </div>
  )
}
