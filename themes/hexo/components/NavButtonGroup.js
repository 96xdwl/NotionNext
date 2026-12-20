import SmartLink from '@/components/SmartLink'
import { useEffect, useState } from 'react'

/**
 * 首页导航大按钮组件
 *
 * 预取错峰：三个按钮都在首屏，若同时以 prefetch='idle' 触发，
 * 浏览器会在 load 后立刻并发拉三份 _next/data（2026-12-20 实测每份 2.1s / 18~20KB），
 * 和首屏图抢同一个连接池。这里改成逐个放开（首轮 500ms，之后每 600ms 一个），
 * 按钮的数据仍在两秒内备好，但首屏图先拿到带宽。
 * saveData 或 2G 网络下完全不预取。
 * @param {*} props
 * @returns
 */
const NavButtonGroup = (props) => {
  const { categoryOptions } = props
  const [unlocked, setUnlocked] = useState(0)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const conn = navigator.connection
    if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''))) {
      return
    }
    const count = (categoryOptions || []).length
    if (!count) return
    const timers = []
    for (let i = 0; i < count; i++) {
      timers.push(
        window.setTimeout(() => {
          setUnlocked(n => (n > i ? n : i + 1))
        }, 500 + i * 600)
      )
    }
    return () => timers.forEach(t => window.clearTimeout(t))
  }, [categoryOptions])

  if (!categoryOptions || categoryOptions.length === 0) {
    return <></>
  }

  return (
    <nav id='home-nav-button' className={'w-full z-10 md:h-72 md:mt-6 xl:mt-32 px-5 py-2 mt-8 flex flex-wrap md:max-w-6xl space-y-2 md:space-y-0 md:flex justify-center max-h-80 overflow-auto'}>
      {categoryOptions?.map((category, index) => {
        return (
          <SmartLink
            key={`${category.name}`}
            title={`${category.name}`}
            href={`/category/${category.name}`}
            passHref
            prefetch={index < unlocked ? 'idle' : false}
            className='text-center text-white shadow-text w-full sm:w-4/5 md:mx-6 md:w-40 md:h-14 lg:h-20 h-14 justify-center items-center flex border-2 cursor-pointer rounded-lg glassmorphism hover:bg-white hover:text-black duration-200 hover:scale-105 active:scale-95 transform'>
               {category.name}
          </SmartLink>
        )
      })}
    </nav>
  )
}
export default NavButtonGroup
