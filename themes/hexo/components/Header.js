import { siteConfig } from '@/lib/config'
import { useGlobal } from '@/lib/global'
import throttle from 'lodash.throttle'
import SmartLink from '@/components/SmartLink'
import { useRouter } from 'next/router'
import { useCallback, useEffect, useRef, useState } from 'react'
import CONFIG from '../config'
import ButtonRandomPost from './ButtonRandomPost'
import CategoryGroup from './CategoryGroup'
import Logo from './Logo'
import { MenuListTop } from './MenuListTop'
import SearchButton from './SearchButton'
import SearchDrawer from './SearchDrawer'
import SideBar from './SideBar'
import SideBarDrawer from './SideBarDrawer'
import TagGroups from './TagGroups'

let windowTop = 0

/**
 * 有的手机 WebView 首帧会把贴顶的 fixed 导航当成普通块参与布局，
 * 把头图整体挤下去几十像素，顶部露出一条页面白底；手指一滑重排后又自己归位。
 * 这里量头图实际位置，被挤下去就用负 marginTop 拉回去，归位后自动撒销。
 */
const pinHeroInPlace = () => {
  if (typeof window === 'undefined') return
  const el = document.querySelector('#header')
  if (!el) return
  const cur = parseFloat(el.style.marginTop || '0') || 0
  const rectTop = el.getBoundingClientRect().top
  const naturalDocTop = rectTop - cur + window.scrollY
  if (naturalDocTop > 1.5) {
    if (Math.round(naturalDocTop) !== -cur) {
      el.style.marginTop = `-${Math.round(naturalDocTop)}px`
    }
  } else if (cur < 0) {
    el.style.marginTop = '0px'
  }
}

/**
 * 临时诊断：访问链接带 ?debug=1 时，左上角显示一段布局数据，方便手机截图定位问题
 */
const mountDebugPanel = () => {
  if (typeof window === 'undefined') return () => {}
  if (!window.location.search.includes('debug=1')) return () => {}
  const box = document.createElement('div')
  box.id = 'dbg-box'
  box.style.cssText =
    'position:fixed;left:0;top:0;z-index:99999;background:#ffff00;color:#000;' +
    'font:12px/1.45 monospace;padding:4px 6px;white-space:pre;pointer-events:none;max-width:100%'
  document.body.appendChild(box)
  const tick = () => {
    const h = document.querySelector('#header')
    const n = document.querySelector('#sticky-nav')
    const tn = document.querySelector('#top-nav')
    const th = document.querySelector('#theme-hexo')
    const r = h ? h.getBoundingClientRect() : null
    const kids = th
      ? [...th.children]
          .slice(0, 4)
          .map(e => (e.id || e.tagName) + ':' + e.offsetHeight)
          .join(' ')
      : '-'
    box.textContent = [
      'build ' + ((window.__NEXT_DATA__ && window.__NEXT_DATA__.buildId) || '?'),
      'headerTop ' + (r ? r.top.toFixed(0) : 'none') + ' h ' + (r ? r.height.toFixed(0) : 0),
      'navPos ' + (n ? getComputedStyle(n).position : '-') + ' navTop ' + (n ? n.getBoundingClientRect().top.toFixed(0) : '-'),
      'topNavPos ' + (tn ? getComputedStyle(tn).position : '-') + ' h ' + (tn ? tn.offsetHeight : '-'),
      'themePT ' + (th ? getComputedStyle(th).paddingTop : '-') + ' bodyPT ' + getComputedStyle(document.body).paddingTop,
      'flow ' + kids,
      'scrollY ' + window.scrollY.toFixed(0),
      'vp ' + window.innerWidth + 'x' + window.innerHeight + ' dpr ' + window.devicePixelRatio,
      'themeColor ' + ((document.querySelector('meta[name="theme-color"]') || {}).content || '-')
    ].join('\n')
  }
  tick()
  const timer = window.setInterval(tick, 800)
  return () => {
    window.clearInterval(timer)
    box.remove()
  }
}

/**
 * 顶部导航
 * @param {*} param0
 * @returns
 */
const Header = props => {
  const searchDrawer = useRef()
  const { tags, currentTag, categories, currentCategory } = props
  const { locale } = useGlobal()
  const router = useRouter()
  const [isOpen, changeShow] = useState(false)
  const showSearchButton = siteConfig('HEXO_MENU_SEARCH', false, CONFIG)
  const showRandomButton = siteConfig('HEXO_MENU_RANDOM', false, CONFIG)

  const homeHero =
    router?.route === '/' && siteConfig('HEXO_HOME_BANNER_ENABLE', null, CONFIG)

  const toggleMenuOpen = () => {
    changeShow(!isOpen)
  }

  const toggleSideBarClose = () => {
    changeShow(false)
  }

  // 监听滚动
  useEffect(() => {
    window.addEventListener('scroll', topNavStyleHandler, { passive: true })
    router.events.on('routeChangeComplete', topNavStyleHandler)
    topNavStyleHandler()
    const raf = requestAnimationFrame(() => topNavStyleHandler())
    return () => {
      cancelAnimationFrame(raf)
      router.events.off('routeChangeComplete', topNavStyleHandler)
      window.removeEventListener('scroll', topNavStyleHandler)
    }
  }, [])

  // 首帧前后多次测量头图位置，发现被挤下去就拉回来
  useEffect(() => {
    if (!homeHero) return
    const timers = [0, 60, 160, 320, 700, 1400, 2500].map(ms =>
      window.setTimeout(pinHeroInPlace, ms)
    )
    window.addEventListener('load', pinHeroInPlace)
    window.addEventListener('resize', pinHeroInPlace)
    return () => {
      timers.forEach(id => window.clearTimeout(id))
      window.removeEventListener('load', pinHeroInPlace)
      window.removeEventListener('resize', pinHeroInPlace)
    }
  }, [homeHero])

  // 临时诊断面板
  useEffect(() => mountDebugPanel(), [])

  const throttleMs = 200

  const topNavStyleHandler = useCallback(
    throttle(() => {
      const scrollS = window.scrollY
      const nav = document.querySelector('#sticky-nav')
      const header = document.querySelector('#header')

      if (homeHero) {
        pinHeroInPlace()
      }

      const headerTop = header ? header.getBoundingClientRect().top : 0
      const headerH = header ? header.clientHeight : 0
      const overImage =
        header && headerTop <= 4 && (scrollS < 10 || scrollS < headerH - 50)

      if (overImage) {
        nav && nav.classList.replace('bg-white', 'bg-none')
        nav && nav.classList.replace('border', 'border-transparent')
        nav && nav.classList.replace('drop-shadow-md', 'shadow-none')
        nav && nav.classList.replace('dark:bg-hexo-black-gray', 'transparent')
        nav && nav.classList.replace('text-black', 'text-white')
      } else {
        nav && nav.classList.replace('bg-none', 'bg-white')
        nav && nav.classList.replace('border-transparent', 'border')
        nav && nav.classList.replace('shadow-none', 'drop-shadow-md')
        nav && nav.classList.replace('transparent', 'dark:bg-hexo-black-gray')
        nav && nav.classList.replace('text-white', 'text-black')
      }

      const showNav =
        scrollS <= windowTop || scrollS < 5 || (header && scrollS <= headerH + 100)
      if (!showNav) {
        nav && nav.classList.replace('top-0', '-top-20')
        windowTop = scrollS
      } else {
        nav && nav.classList.replace('-top-20', 'top-0')
        windowTop = scrollS
      }
    }, throttleMs)
  )

  const searchDrawerSlot = (
    <>
      {categories && (
        <section className='mt-8'>
          <div className='text-sm flex flex-nowrap justify-between font-light px-2'>
            <div className='text-gray-600 dark:text-gray-200'>
              <i className='mr-2 fas fa-th-list' />
              {locale.COMMON.CATEGORY}
            </div>
            <SmartLink
              href={'/category'}
              passHref
              className='mb-3 text-gray-400 hover:text-black dark:text-gray-400 dark:hover:text-white hover:underline cursor-pointer'>
              {locale.COMMON.MORE} <i className='fas fa-angle-double-right' />
            </SmartLink>
          </div>
          <CategoryGroup
            currentCategory={currentCategory}
            categories={categories}
          />
        </section>
      )}

      {tags && (
        <section className='mt-4'>
          <div className='text-sm py-2 px-2 flex flex-nowrap justify-between font-light dark:text-gray-200'>
            <div className='text-gray-600 dark:text-gray-200'>
              <i className='mr-2 fas fa-tag' />
              {locale.COMMON.TAGS}
            </div>
            <SmartLink
              href={'/tag'}
              passHref
              className='text-gray-400 hover:text-black  dark:hover:text-white hover:underline cursor-pointer'>
              {locale.COMMON.MORE} <i className='fas fa-angle-double-right' />
            </SmartLink>
          </div>
          <div className='p-2'>
            <TagGroups tags={tags} currentTag={currentTag} />
          </div>
        </section>
      )}
    </>
  )

  return (
    <div
      id='top-nav'
      className='z-40'
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: 0,
        zIndex: 40
      }}>
      <SearchDrawer cRef={searchDrawer} slot={searchDrawerSlot} />

      <div
        id='sticky-nav'
        style={{
          position: 'fixed',
          left: 0,
          width: '100%',
          zIndex: 20
        }}
        className={`top-0 duration-300 transition-all shadow-none bg-none ${
          homeHero ? 'text-white' : 'text-black'
        } dark:bg-hexo-black-gray dark:text-gray-200 w-full transform border-transparent dark:border-transparent [text-shadow:0_1px_2px_rgba(0,0,0,0.35)]`}>
        <div className='w-full flex justify-between items-center px-4 py-2'>
          <div className='flex'>
            <Logo {...props} />
          </div>

          <div className='mr-1 flex justify-end items-center '>
            <div className='hidden lg:flex'>
              {' '}
              <MenuListTop {...props} />
            </div>
            <div
              onClick={toggleMenuOpen}
              className='w-8 justify-center items-center h-8 cursor-pointer flex lg:hidden'>
              {isOpen ? (
                <i className='fas fa-times' />
              ) : (
                <i className='fas fa-bars' />
              )}
            </div>
            {showSearchButton && <SearchButton />}
            {showRandomButton && <ButtonRandomPost {...props} />}
          </div>
        </div>
      </div>

      <SideBarDrawer isOpen={isOpen} onClose={toggleSideBarClose}>
        <SideBar {...props} />
      </SideBarDrawer>
    </div>
  )
}

export default Header
