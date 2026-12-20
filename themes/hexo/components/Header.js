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

  /**
   * 首页叠加了大图 hero：首帧就是全透明 + 白字，不靠 effect 补。
   */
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
    // 首帧 DOM 可能还没就绪，下一帧再对一次
    const raf = requestAnimationFrame(() => topNavStyleHandler())
    return () => {
      cancelAnimationFrame(raf)
      router.events.off('routeChangeComplete', topNavStyleHandler)
      window.removeEventListener('scroll', topNavStyleHandler)
    }
  }, [])

  /**
   * 手机上首次进入首页时，浏览器会把贴顶的 fixed 导航当成普通块参与一次布局，
   * 把 hero 挤下去 40 多像素，顶部露出一条页面的白底；手指稍微一滑又会自己归位。
   * 这里在首帧后用 1px 的瞬时滚动回位，强制浏览器重算一次 fixed 布局。
   * 1px 不可见，用户无感。
   */
  const nudgeRef = useRef(false)
  useEffect(() => {
    if (!homeHero) return
    const nudge = () => {
      if (typeof window === 'undefined') return
      if (window.scrollY !== 0) return
      try {
        window.scrollTo({ top: 1, left: 0, behavior: 'instant' })
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
        nudgeRef.current = true
      } catch (e) {
        window.scrollTo(0, 1)
        window.scrollTo(0, 0)
      }
    }
    const timers = [60, 320, 1000].map(ms => window.setTimeout(nudge, ms))
    window.addEventListener('load', nudge)
    return () => {
      timers.forEach(id => window.clearTimeout(id))
      window.removeEventListener('load', nudge)
    }
  }, [homeHero])

  const throttleMs = 200

  const topNavStyleHandler = useCallback(
    throttle(() => {
      const scrollS = window.scrollY
      const nav = document.querySelector('#sticky-nav')
      const header = document.querySelector('#header')

      const headerTop = header ? header.getBoundingClientRect().top : 0
      // 只在“头图真的铺到了顶部、而且已经滚回头图范围”时，才用白字
      const overImage =
        header &&
        headerTop <= 4 &&
        (scrollS < 10 || scrollS < header.clientHeight - 50)

      if (overImage) {
        // 透明导航：不画底色，文字转白，靠阴影链住亮图
        nav && nav.classList.replace('bg-white', 'bg-none')
        nav && nav.classList.replace('border', 'border-transparent')
        nav && nav.classList.replace('drop-shadow-md', 'shadow-none')
        nav && nav.classList.replace('dark:bg-hexo-black-gray', 'transparent')
        nav && nav.classList.replace('text-black', 'text-white')
      } else {
        // 离开头图（或头图没顶到页边）：白底黑字，保证可读
        nav && nav.classList.replace('bg-none', 'bg-white')
        nav && nav.classList.replace('border-transparent', 'border')
        nav && nav.classList.replace('shadow-none', 'drop-shadow-md')
        nav && nav.classList.replace('transparent', 'dark:bg-hexo-black-gray')
        nav && nav.classList.replace('text-white', 'text-black')
      }

      // 导航栏不在头图里，且页面向下滚动一定程度 隐藏导航栏
      const showNav =
        scrollS <= windowTop ||
        scrollS < 5 ||
        (header && scrollS <= header.clientHeight + 100)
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

  /**
   * 顶部导航：全透明，不画底色。
   * - 压在深色头图上：白字 + 轻阴影
   * - 离开头图：自动转黑字，并在滚动后成白底横条
   */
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

      {/* 导航栏 */}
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

          {/* 右侧功能 */}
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

      {/* 折叠侧边栏 */}
      <SideBarDrawer isOpen={isOpen} onClose={toggleSideBarClose}>
        <SideBar {...props} />
      </SideBarDrawer>
    </div>
  )
}

export default Header
