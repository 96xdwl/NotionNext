// import Image from 'next/image'
import { siteConfig } from '@/lib/config'
import { useGlobal } from '@/lib/global'
import { loadExternalResource } from '@/lib/utils'
import { useEffect } from 'react'
import CONFIG from '../config'
import NavButtonGroup from './NavButtonGroup'

let wrapperTop = 0

/**
 * 首屏区块的关键几何用内联样式固定：即使外部 CSS 晚到，hero 也不会跳，避免 CLS。
 */
const heroStyle = {
  position: 'relative',
  width: '100%',
  height: '100vh',
  minHeight: '100vh',
  backgroundColor: '#000'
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
 * 窄屏（手机 / 小屏平板）用的小图断点
 */
const NARROW_COVER_MAX_WIDTH = 820

/**
 * 满屏高度改用 dvh 覆盖下面内联的 100vh。
 *
 * 手机上 vh 指的是「地址栏收起时」的最大可视高度：往下滑地址栏收起、
 * 可视高度变化，hero 跟着变高变矮，后面的内容就整体位移一次，
 * 表现就是「往下拉页面跳一下」，往上滑再跳回来。
 * dvh 恒等于当前可见区域高度，滚动过程中不再触发这类重排。
 * 老浏览器不认识 dvh，整段 @supports 直接忽略，仍旧用 100vh 兜底。
 *
 * 内联样式的优先级高于 class，所以这里必须 !important 才盖得住。
 */
const HERO_DVH_CSS =
  '@supports (height:100dvh){' +
  '#header{height:100dvh!important;min-height:100dvh!important}' +
  '#header .header-cover{height:100dvh!important}' +
  '}'

/**
 * 把封面地址拆成「桌面原图 + 窄屏小图」两条背景图声明。
 *
 * 必应每日一图这类图源本身带 w/h 尺寸参数：1280x720 约 148KB，
 * 而手机纵向铺满时实际只用到其中很窄的一条，换 800x450（约 68KB）
 * 肉眼几乎无差，首屏能少下 ~80KB。
 *
 * 为什么用 <style> + 媒体查询、而不是挂载后用 JS 换地址：
 * 不匹配的媒体查询里的背景图浏览器根本不会下载；而 JS 换图必然先把大图
 * 下完再换，等于多下一次。
 *
 * 地址里没有 w= 参数（普通图片源）时返回 null，走原来的内联写法。
 */
function buildCoverStyle(cover) {
  if (!cover || typeof cover !== 'string') {
    return null
  }
  // 含尖括号的内容直接放弃，避免把内联样式表写坏
  if (/[<>]/.test(cover)) {
    return null
  }
  if (!/[?&]w=\d+/.test(cover)) {
    return null
  }
  const narrow = cover
    .replace(/([?&])w=\d+/, '$1w=800')
    .replace(/([?&])h=\d+/, '$1h=450')
  return {
    desktop: `url("${cover}")`,
    css:
      `#header-cover{background-image:url("${cover}")}` +
      `@media (max-width:${NARROW_COVER_MAX_WIDTH}px){#header-cover{background-image:url("${narrow}")}}`
  }
}

/**
 * 顶部全屏大图
 * @returns
 */
const HeroInner = props => {
  const { siteInfo } = props
  const { locale } = useGlobal()
  const heroCover = siteInfo?.pageCover
  const coverStyle = buildCoverStyle(heroCover)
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
    <>
      {/*
        封面按视口取两档尺寸，规则放在 <style> 里由浏览器自己挑，
        不匹配的那张不会下载。
      */}
      {coverStyle && (
        <style dangerouslySetInnerHTML={{ __html: coverStyle.css }} />
      )}
      {/* 满屏高度用 dvh，避免手机地址栏收起/展开时 hero 变高变矮把页面顶跳 */}
      <style dangerouslySetInnerHTML={{ __html: HERO_DVH_CSS }} />
      <header
        id='header'
        style={{ ...heroStyle, zIndex: 1 }}
        className='w-full h-screen relative bg-black'>
        <div
          style={heroInnerStyle}
          className='text-white absolute bottom-0 flex flex-col h-full items-center justify-center w-full '>
          {/* 站点标题 */}
          <div className='hero-title font-bold text-4xl md:text-5xl shadow-text'>
            {siteInfo?.title || siteConfig('TITLE')}
          </div>
          {/* 站点欢迎语 */}
          <div className='hero-greeting mt-2 h-12 items-center text-center font-light shadow-text text-lg'>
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

        {/*
          封图用元素背景图绘制，不用 <img> + object-fit: cover：
          Android WebView 里带 object-fit 的大图会单独成层，首帧可能被画成
          缩小 + 错位（滚动后才自愈）。背景图走主图层绘制路径。
        */}
        <div
          id='header-cover'
          className='header-cover w-full h-screen'
          style={{
            backgroundImage: coverStyle
              ? undefined
              : heroCover
                ? `url("${heroCover}")`
                : 'none',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            backgroundColor: '#000'
          }}
        />
      </header>
    </>
  )
}

export default HeroInner
