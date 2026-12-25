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
#loading-box{position:fixed;inset:0;z-index:1001;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;user-select:none;background:radial-gradient(1200px 800px at 50% 42%, #f2f0ff 0%, #ffffff 58%);transition:opacity .25s ease,visibility .25s ease}
#loading-box.loaded{opacity:0;visibility:hidden;pointer-events:none}
#loading-box .loading-avatar{position:relative;display:flex;align-items:center;justify-content:center}
/* 扩散呼吸光圈 */
#loading-box .loading-avatar::before{content:'';position:absolute;inset:0;border-radius:50%;border:2px solid rgba(146,140,238,.45);animation:nn-ripple 1.6s ease-out infinite}
#loading-box .loading-img{width:100px;height:100px;border-radius:50%;border:3px solid #fff;object-fit:cover;box-shadow:0 12px 32px -10px rgba(76,66,150,.4),0 2px 8px rgba(76,66,150,.18);animation:nn-breathe 1.8s ease-in-out infinite}
#loading-box .loading-image-dot{width:28px;height:28px;background:#6bdf8f;position:absolute;right:-2px;bottom:-2px;border-radius:50%;border:5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.15)}
/* 底部三点加载 */
#loading-box .loading-dots{display:flex;gap:9px}
#loading-box .loading-dots span{display:inline-block;width:8px;height:8px;border-radius:50%;background:#928cee;opacity:.55;animation:nn-dot 1.2s ease-in-out infinite}
#loading-box .loading-dots span:nth-child(2){animation-delay:.18s}
#loading-box .loading-dots span:nth-child(3){animation-delay:.36s}
@keyframes nn-ripple{0%{transform:scale(1);opacity:.6}100%{transform:scale(1.38);opacity:0}}
@keyframes nn-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}
@keyframes nn-dot{0%,100%{opacity:.35;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}
html.dark #loading-box{background:radial-gradient(1200px 800px at 50% 42%, #17151f 0%, #000 58%)}
html.dark #loading-box .loading-img{border-color:#000}
html.dark #loading-box .loading-image-dot{border-color:#000}
html.dark #loading-box .loading-dots span{background:#928cee}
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
      <div className='loading-dots' aria-hidden>
        <span /><span /><span />
      </div>
    </div>
  )
}
