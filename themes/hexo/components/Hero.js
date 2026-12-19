// import Image from 'next/image'
import LazyImage from '@/components/LazyImage'
import { siteConfig } from '@/lib/config'
import { useGlobal } from '@/lib/global'
import { loadExternalResource } from '@/lib/utils'
import { useEffect } from 'react'
import CONFIG from '../config'
import NavButtonGroup from './NavButtonGroup'

let wrapperTop = 0

/**
 * 每日封面：把配置里的模板按“当天日期”实例化成一张具体图片地址。
 *
 * 支持占位符：{ymd} 20261219 / {ym} 202612 / {doy} 1-366
 * 例：'https://picsum.photos/seed/i5dy-{ymd}/1920/1080'（按日换图，约 220KB）
 *     'https://api.bimg.cc/today'（必应每日一图，约 320KB，图质更好）
 *
 * 换图原理：值在 SSR 时算一次并写进 HTML，页面随 ISR（NEXT_REVALIDATE_SECOND，
 * 本站 3600s）重新生成，所以跨天后最迟一小时首页就会换图，不需要重新部署。
 *
 * 想关掉或改图源：在 Notion 配置中心加一行 DAILY_COVER_URL
 * （改成自己的模板；留空/填 false 即关闭）。
 */
const DAILY_COVER_DEFAULT = 'https://api.bimg.cc/today'

const buildDailyCover = tpl => {
  if (!tpl || typeof tpl !== 'string') return ''
  const offset = Number(siteConfig('DAILY_COVER_TZ_OFFSET')) || 8
  const local = new Date(Date.now() + offset * 3600 * 1000)
  const y = local.getUTCFullYear()
  const m = local.getUTCMonth() + 1
  const d = local.getUTCDate()
  const ymd = `${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`
  const dayOfYear = Math.floor(
    (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000
  )
  return tpl
    .replace(/\{ymd\}/g, ymd)
    .replace(/\{ym\}/g, ymd.slice(0, 6))
    .replace(/\{doy\}/g, String(dayOfYear))
}

/**
 * 首屏区块的关键几何用内联样式固定：
 * 即使外部 CSS 晚到，hero 也不会从“无样式高度”跳到 100vh，从而避免 CLS。
 */
const heroStyle = {
  position: 'relative',
  width: '100%',
  height: '100vh',
  minHeight: '100vh',
  backgroundColor: '#000',
  overflow: 'hidden'
}

const heroInnerStyle = {
  position: 'absolute',
  left: 0,
  bottom: 0,
  width: '100%',
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#fff'
}

/**
 * 顶部全屏大图
 * @returns
 */
const Hero = props => {
  const { siteInfo } = props
  const { locale } = useGlobal()
  // 每日封面优先（见上方 buildDailyCover）；它加载失败就回退到站点封面，避免首屏变白
  const heroCover =
    buildDailyCover(
      siteConfig('DAILY_COVER_URL', DAILY_COVER_DEFAULT)
    ) || siteInfo?.pageCover
  const scrollToWrapper = () => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    window.scrollTo({ top: wrapperTop - 2 * rem, behavior: 'smooth' })
  }

  const GREETING_WORDS = siteConfig('GREETING_WORDS')
  const GREETING_WORDS_TYPE_SPEED =
    Number(siteConfig('GREETING_WORDS_TYPE_SPEED')) || 200
  const GREETING_WORDS_BACK_SPEED =
    Number(siteConfig('GREETING_WORDS_BACK_SPEED')) || 100
  useEffect(() => {
    let disposed = false
    let typedInstance
    updateHeaderHeight()

    if (document.getElementById('typed')) {
      loadExternalResource('/js/typed.min.js', 'js')
        .then(() => {
          if (!disposed && window.Typed) {
            typedInstance = new window.Typed('#typed', {
              strings: GREETING_WORDS.split(','),
              typeSpeed: GREETING_WORDS_TYPE_SPEED,
              backSpeed: GREETING_WORDS_BACK_SPEED,
              backDelay: 400,
              showCursor: true,
              smartBackspace: true
            })
          }
        })
        .catch(() => {})
    }

    window.addEventListener('resize', updateHeaderHeight)
    return () => {
      disposed = true
      typedInstance?.destroy()
      window.removeEventListener('resize', updateHeaderHeight)
    }
  }, [GREETING_WORDS, GREETING_WORDS_TYPE_SPEED, GREETING_WORDS_BACK_SPEED])

  function updateHeaderHeight() {
    requestAnimationFrame(() => {
      const wrapperElement = document.getElementById('wrapper')
      wrapperTop = wrapperElement?.offsetTop
    })
  }

  return (
    <header
      id='header'
      style={{ ...heroStyle, zIndex: 1 }}
      className='w-full h-screen relative bg-black'>
      <div
        style={heroInnerStyle}
        className='text-white absolute bottom-0 flex flex-col h-full items-center justify-center w-full '>
        {/* 站点标题 */}
        <div className='font-bold text-4xl md:text-5xl shadow-text'>
          {siteInfo?.title || siteConfig('TITLE')}
        </div>
        {/* 站点欢迎语 */}
        <div className='mt-2 h-12 items-center text-center font-light shadow-text text-lg'>
          <span id='typed' />
        </div>

        {/* 首页导航大按钮 */}
        {siteConfig('HEXO_HOME_NAV_BUTTONS', null, CONFIG) && (
          <NavButtonGroup {...props} />
        )}

        {/* 滚动按钮 */}
        <div
          onClick={scrollToWrapper}
          className='z-10 cursor-pointer w-full text-center py-4 text-3xl absolute bottom-10 text-white [text-shadow:0_0_0.1em_black,0_0_0.2em_black]'>
          <div className='opacity-70 animate-bounce text-xs'>
            {siteConfig('HEXO_SHOW_START_READING', null, CONFIG) &&
              locale.COMMON.START_READING}
          </div>
          <i className='opacity-70 animate-bounce fas fa-angle-down' />
        </div>
      </div>

      <LazyImage
        priority
        id='header-cover'
        alt={siteInfo?.title}
        src={heroCover}
        fallbackSrc={siteInfo?.pageCover}
        width={1920}
        height={1080}
        className={`header-cover w-full h-screen object-cover object-center ${siteConfig('HEXO_HOME_NAV_BACKGROUND_IMG_FIXED', null, CONFIG) ? 'fixed' : ''}`}
      />
    </header>
  )
}

export default Hero
