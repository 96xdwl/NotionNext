import busuanzi from '@/lib/plugins/busuanzi'
import { useRouter } from 'next/router'
import { useGlobal } from '@/lib/global'
import { useEffect } from 'react'

let path = ''
let queued = false

// 统计请求实测要 0.6~1.1s（events.vercount.one 的两次 POST，2026-12-20 实测
// 1,021ms / 715ms），放在首屏渲染期间会跟 chunk、首图抢连接和主线程。
// 统一推到浏览器空闲：数字晚一两秒出来，页面上看不出来；queued 用来吞掉
// theme 从空到有值那一次重复触发（原先会打两次 POST）。
const scheduleFetch = () => {
  if (queued) return
  queued = true
  const run = () => {
    queued = false
    busuanzi.fetch()
  }
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(run, { timeout: 2500 })
  } else {
    setTimeout(run, 800)
  }
}

export default function Busuanzi () {
  const { theme } = useGlobal()
  const router = useRouter()
  router.events.on('routeChangeComplete', (url, option) => {
    if (url !== path) {
      path = url
      scheduleFetch()
    }
  })

  // 更换主题时更新
  useEffect(() => {
    if (theme) {
      scheduleFetch()
    }
  }, [theme])
  return null
}
