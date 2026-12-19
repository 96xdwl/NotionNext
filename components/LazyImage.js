import { siteConfig } from '@/lib/config'
import Head from 'next/head'
import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Notion 图片代理地址：
 * - https://www.notion.so/image/<enc>?table=block&id=...
 * - https://img.notionusercontent.com/...
 *
 * 两者都支持 &width=N：由 Notion 服务端按宽度重出图，且返回的就是 WebP。
 * 实测同一张封面：原图 195KB → width=900 80KB → width=400 26KB。
 * 第三方图片 CDN（wsrv.nl 等）回源会被 Notion 拒（403），所以只能靠官方代理缩。
 */
const NOTION_IMAGE_RE = /^https?:\/\/((www\.)?notion\.so\/image\/|img\.notionusercontent\.com\/)/i

// 取图宽度阶梯：400 / 560 / 720 / 900 / 1080。超过 1080 就是原图，再大没意义
const WIDTH_STEPS = [400, 560, 720, 900, 1080]

const quantizeWidth = width => {
  const w = Math.round(Number(width) || 0)
  if (!w) {
    return 0
  }
  return WIDTH_STEPS.find(step => step >= w) || WIDTH_STEPS[WIDTH_STEPS.length - 1]
}

const getTargetImageWidth = (width, maxWidth) => {
  const parsedWidth = Number(width)
  const parsedMaxWidth = Number(maxWidth)

  if (Number.isFinite(parsedWidth) && parsedWidth > 0) {
    return Number.isFinite(parsedMaxWidth) && parsedMaxWidth > 0
      ? Math.min(parsedWidth, parsedMaxWidth)
      : parsedWidth
  }

  return maxWidth
}

/**
 * 改写图片地址里的宽度参数，兼容两种形式：
 * - 明文：...?width=1080 / ...&w=1080
 * - Notion 图片代理把原图地址整体 URL 编码后的：...%3Fwidth%3D1080...
 */
const rewriteImgWidth = (src, width) => {
  if (!src || !width) {
    return src
  }
  return src
    .replace(/width=\d+/i, `width=${width}`)
    .replace(/([?&])w=\d+/i, `$1w=${width}`)
    .replace(/(width|w)%3D\d+/gi, (_, key) => `${key}%3D${width}`)
}

const hasWidthParam = src =>
  /[?&](w|width)=\d+/i.test(src) || /(w|width)%3D\d+/i.test(src)

/**
 * 统一入口：先把已有的宽度参数改掉；Notion 代理地址本来就没有 width，则追加一个。
 * 非 Notion 域名（如自建图床）不动，避免拼出无效参数。
 */
const withWidth = (src, width) => {
  if (!src || !width) {
    return src
  }
  const rewritten = rewriteImgWidth(src, width)
  if (hasWidthParam(rewritten) || !NOTION_IMAGE_RE.test(rewritten)) {
    return rewritten
  }
  return `${rewritten}${rewritten.includes('?') ? '&' : '?'}width=${width}`
}

/**
 * 首屏大图（priority）用 srcset 交给浏览器自己选尺寸。
 *
 * 候选只放 780w 与 1080w 两档：
 * - 手机（390×DPR2≈780）命中 780w，实测 271 KB → 133 KB；
 * - 桌面（1350×DPR1）没有 ≥1350 的候选，回退到最大的 1080w。
 * 如果第三档放 1440w，桌面反而会从 271 KB 跳到 466 KB，所以故意不给。
 */
const buildPrioritySrcSet = src => {
  if (!src) {
    return null
  }
  const small = withWidth(src, 780)
  const large = withWidth(src, 1080)
  if (!small || !large || small === large) {
    return null
  }
  return `${small} 780w, ${large} 1080w`
}

/**
 * 根据元素实际占位宽度算取图宽度（CSS px × DPR，DPR 封顶 2，再封顶 IMAGE_COMPRESS_WIDTH）
 */
const measureTargetWidth = el => {
  if (!el || typeof window === 'undefined') {
    return 0
  }
  const rect = el.getBoundingClientRect()
  const layoutWidth = rect.width || el.clientWidth || 0
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  return Math.round(layoutWidth * dpr)
}

/**
 * 把目标像素宽落到阶梯上，再拼成最终地址
 */
const fitImageWidth = (src, pixelWidth) => {
  if (!src) {
    return null
  }
  const maxWidth = Number(siteConfig('IMAGE_COMPRESS_WIDTH')) || 1080
  const target = Math.min(quantizeWidth(pixelWidth) || maxWidth, maxWidth)
  return withWidth(src, target)
}

/**
 * 图片懒加载
 * @param {*} param0
 * @returns
 */
export default function LazyImage({
  priority,
  id,
  src,
  srcSet,
  sizes,
  alt,
  fallbackSrc,
  placeholderSrc,
  className,
  width,
  height,
  title,
  onLoad,
  onClick,
  style,
  loading
}) {
  const defaultSiteTitle = siteConfig('TITLE') || siteConfig('AUTHOR') || 'Tangly'
  const resolvedAlt =
    alt && alt !== 'notion image' && alt !== 'Lazy loaded image'
      ? alt
      : title || `${defaultSiteTitle} 配图`
  const maxWidth = siteConfig('IMAGE_COMPRESS_WIDTH')
  const targetImageWidth = getTargetImageWidth(width, maxWidth)
  const defaultPlaceholderSrc = siteConfig('IMG_LAZY_LOAD_PLACEHOLDER')
  const imageRef = useRef(null)

  // priority 图优先用调用方传入的 srcSet，否则自动按 780/1080 生成一份
  const responsiveSrcSet = srcSet || (priority ? buildPrioritySrcSet(src) : null)
  const responsiveSizes = responsiveSrcSet ? sizes || '100vw' : undefined
  const resolvedSrc = responsiveSrcSet
    ? src
    : adjustImgSize(src, targetImageWidth)

  const [currentSrc, setCurrentSrc] = useState(
    priority && src
      ? resolvedSrc
      : placeholderSrc || defaultPlaceholderSrc
  )
  const [imageLoaded, setImageLoaded] = useState(Boolean(priority && src))

  /**
   * 图片加载完成（含首屏 priority 图）
   */
  const handleImageLoaded = useCallback(() => {
    if (typeof onLoad === 'function') {
      onLoad()
    }
    setImageLoaded(true)
    if (imageRef.current) {
      imageRef.current.classList.remove('lazy-image-placeholder')
    }
  }, [onLoad])

  const handleImageError = useCallback(() => {
    if (imageRef.current) {
      // 优先回退 fallbackSrc，再尝试 placeholderSrc，最后 defaultPlaceholderSrc
      if (imageRef.current.src !== fallbackSrc && fallbackSrc) {
        imageRef.current.src = fallbackSrc
      } else if (imageRef.current.src !== placeholderSrc && placeholderSrc) {
        imageRef.current.src = placeholderSrc
      } else {
        imageRef.current.src = defaultPlaceholderSrc
      }
      setImageLoaded(true)
      imageRef.current.classList.remove('lazy-image-placeholder')
    }
  }, [defaultPlaceholderSrc, fallbackSrc, placeholderSrc])

  useEffect(() => {
    // 首屏 priority 图由 <img> 自己（配合下面 <Head> 里的 preload）加载，
    // 这里不能再 new Image() 预热一次：promise 式预加载会把 src / srcset 各拉一遍，
    // 实测手机上 780w 和 1080w 两个变体都被请求，白白多传一倍流量。
    if (priority) {
      return
    }

    const imageElement = imageRef.current

    // 按元素实际占位宽度取图：卡片在 3 列网格里只有 380px 宽，
    // 之前一律按屏幕宽×DPR 取 1080，白白多传一倍以上
    const pickSrc = el =>
      fitImageWidth(src, measureTargetWidth(el)) ||
      adjustImgSize(src, targetImageWidth) ||
      defaultPlaceholderSrc

    // 检查浏览器是否支持IntersectionObserver
    if (!window.IntersectionObserver) {
      // 降级处理：直接加载图片
      const adjustedImageSrc = pickSrc(imageElement)
      const img = new Image()
      img.src = adjustedImageSrc
      img.onload = () => {
        setCurrentSrc(adjustedImageSrc)
        handleImageLoaded()
      }
      img.onerror = handleImageError
      return
    }

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const adjustedImageSrc = pickSrc(entry.target)
            // 预加载图片
            const img = new Image()
            // 设置图片解码优先级
            if ('decoding' in img) {
              img.decoding = 'async'
            }
            img.src = adjustedImageSrc
            img.onload = () => {
              setCurrentSrc(adjustedImageSrc)
              handleImageLoaded()
            }
            img.onerror = handleImageError

            observer.unobserve(entry.target)
          }
        })
      },
      {
        rootMargin: siteConfig('LAZY_LOAD_THRESHOLD', '200px'),
        threshold: 0.1
      }
    )

    if (imageElement) {
      observer.observe(imageElement)
    }

    return () => {
      if (imageElement) {
        observer.unobserve(imageElement)
      }
    }
  }, [
    src,
    priority,
    targetImageWidth,
    defaultPlaceholderSrc,
    handleImageError,
    handleImageLoaded
  ])

  // 动态添加width、height和className属性，仅在它们为有效值时添加
  const imgProps = {
    ref: imageRef,
    src: currentSrc,
    'data-src': src, // 存储原始图片地址
    alt: resolvedAlt,
    onLoad: handleImageLoaded,
    onError: handleImageError,
    className: `${className || ''}${imageLoaded ? '' : ' lazy-image-placeholder'}`,
    style: {
      aspectRatio: width && height ? `${width} / ${height}` : undefined,
      containIntrinsicSize: width || height ? undefined : '300px 200px',
      ...style
    },
    onClick,
    // 性能优化属性
    loading: priority ? 'eager' : loading || 'lazy',
    decoding: 'async',
    // 现代图片格式支持
    ...(siteConfig('WEBP_SUPPORT') && { 'data-webp': true }),
    ...(siteConfig('AVIF_SUPPORT') && { 'data-avif': true })
  }

  if (id) imgProps.id = id
  if (title) imgProps.title = title
  if (width) imgProps.width = width
  if (height) imgProps.height = height
  if (priority) imgProps.fetchpriority = 'high'
  if (responsiveSrcSet) {
    imgProps.srcSet = responsiveSrcSet
    imgProps.sizes = responsiveSizes
  }

  if (!src) {
    return null
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt={imgProps.alt} {...imgProps} />
      {/* 预加载 */}
      {priority && (
        <Head>
          {responsiveSrcSet ? (
            <link
              rel='preload'
              as='image'
              imagesrcset={responsiveSrcSet}
              imagesizes={responsiveSizes}
              fetchpriority='high'
            />
          ) : (
            <link
              rel='preload'
              as='image'
              href={adjustImgSize(src, targetImageWidth)}
              fetchpriority='high'
            />
          )}
        </Head>
      )}
    </>
  )
}

/**
 * 根据窗口尺寸决定图片宽度（没有元素上下文时的兜底，例如 priority 图的 preload）
 *
 * 1. 高分屏按 DPR 提宽（最多 2 倍）
 * 2. 落到取图阶梯上，并以 IMAGE_COMPRESS_WIDTH 封顶
 * 3. 同时兼容明文查询参数与 Notion 图片代理里被 URL 编码后的形式
 * @param {*} src
 * @param {*} maxWidth
 */
const adjustImgSize = (src, maxWidth) => {
  if (!src) {
    return null
  }
  const screenWidth =
    (typeof window !== 'undefined' && window?.screen?.width) || maxWidth
  const parsedMaxWidth = Number(maxWidth)
  const dpr =
    (typeof window !== 'undefined' && Math.min(window.devicePixelRatio || 1, 2)) || 1
  const preferredWidth =
    Number(screenWidth) > 0 ? Math.round(Number(screenWidth) * dpr) : 0
  const targetWidth =
    Number.isFinite(parsedMaxWidth) && parsedMaxWidth > 0
      ? Math.min(preferredWidth || parsedMaxWidth, parsedMaxWidth)
      : preferredWidth || screenWidth

  // 屏幕尺寸大于默认图片尺寸，没必要再压缩
  if (!targetWidth) {
    return src
  }

  return withWidth(src, quantizeWidth(targetWidth) || targetWidth)
}
