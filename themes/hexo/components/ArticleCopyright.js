import { useGlobal } from '@/lib/global'
import SmartLink from '@/components/SmartLink'
import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import CONFIG from '../config'
import { siteConfig } from '@/lib/config'
import NotByAI from '@/components/NotByAI'
import { resolveArticleCopyrightText } from '@/lib/utils/articleCopyright'

export default function ArticleCopyright({ post }) {
  const router = useRouter()
  // 文章规范地址：post.href 是构建期算好的站内路径（形如 /software/58.html），
  // 拼上去尾斜杠的 LINK。不能用 siteConfig('LINK') + router.asPath：
  // EdgeOne 进函数前会把 /x.html 改写成 /x，拼出来是 https://blog.i5dy.com//software/58 这种双斜杠、丢后缀的错地址。
  // 注意 post.url 在文章对象上是不存在的（别指望它），只有分页列表项里才有。
  const canonicalUrl = resolveCanonicalUrl(post)
  const [path, setPath] = useState(
    canonicalUrl || siteConfig('LINK') + router.asPath
  )
  useEffect(() => {
    // 只有拿不到站内路径的旧数据，才退回浏览器当前地址
    if (!canonicalUrl) {
      setPath(window.location.href)
    }
  }, [canonicalUrl])

  const { locale } = useGlobal()
  const copyrightText = resolveArticleCopyrightText({
    post,
    locale,
    mode: siteConfig('HEXO_ARTICLE_COPYRIGHT', null, CONFIG)
  })
  // 原文链接：取自 Notion 文章的「网址」列，为空则不显示这一行
  const originalUrl = normalizeOriginalUrl(post)

  if (!copyrightText) {
    return <></>
  }

  return (
    <section className='dark:text-gray-300 mt-6 mx-1 '>
      <ul className='overflow-x-auto whitespace-nowrap text-sm dark:bg-gray-900/60 bg-gray-100/80 p-5 leading-8 border-l-2 border-indigo-500 rounded-xl'>
        <li>
          <strong className='mr-2'>{locale.COMMON.AUTHOR}:</strong>
          <SmartLink href={'/about'} className='hover:underline'>
            {siteConfig('AUTHOR')}
          </SmartLink>
        </li>
        <li>
          <strong className='mr-2'>{locale.COMMON.URL}:</strong>
          <a
            className='whitespace-normal break-words hover:underline'
            href={path}
          >
            {path}
          </a>
        </li>
        {originalUrl && (
          <li>
            <strong className='mr-2'>
              {locale?.COMMON?.ORIGINAL || '原文'}:
            </strong>
            <a
              className='whitespace-normal break-words hover:underline'
              href={originalUrl}
              target='_blank'
              rel='noopener noreferrer'
            >
              {originalUrl}
            </a>
          </li>
        )}
        <li>
          <strong className='mr-2'>{locale.COMMON.COPYRIGHT}:</strong>
          {copyrightText}
        </li>
        {siteConfig('HEXO_ARTICLE_NOT_BY_AI', false, CONFIG) && (
          <li>
            <NotByAI />
          </li>
        )}
      </ul>
    </section>
  )
}

/**
 * 拼文章在本站的规范地址：LINK（去尾斜杠）+ post.href
 * - post.href 形如 /software/58.html，已含伪静态后缀
 * - href 本身是外链则原样返回
 */
function resolveCanonicalUrl(post) {
  const href = String(post?.href || '').trim()
  if (!href) {
    return ''
  }
  if (/^https?:\/\//i.test(href)) {
    return href
  }
  const base = String(siteConfig('LINK') || '').replace(/\/+$/, '')
  if (!base) {
    return ''
  }
  return `${base}${href.startsWith('/') ? href : `/${href}`}`
}

/**
 * 读取 Notion 文章的「网址」属性，作为「原文」链接
 * - 只认 Notion 列名「网址」（该列原样映射到 post['网址']）
 * - 这里不要读 post.url：那个字段是文章在本站的规范地址（由 canonicalUrl 使用），不是原文地址
 * - 没填就是 undefined，返回空字符串，调用处整行不渲染
 * - 没带协议头的值（如 mp.weixin.qq.com/s/xxx）自动补 https://
 */
function normalizeOriginalUrl(post) {
  const raw = post?.['网址'] ?? ''
  const value = Array.isArray(raw) ? raw.join('') : String(raw || '')
  const trimmed = value.trim()
  if (!trimmed) {
    return ''
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed
  }
  if (/^\/\//.test(trimmed)) {
    return `https:${trimmed}`
  }
  // 至少要像个域名，避免把普通文字渲染成链接
  if (!/^[\w-]+(\.[\w-]+)+/.test(trimmed)) {
    return ''
  }
  return `https://${trimmed}`
}
