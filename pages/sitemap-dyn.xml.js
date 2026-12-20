// pages/sitemap-dyn.xml.js
//
// EdgeOne Pages 的构建产物里长期残留一个静态 sitemap.xml（旧逻辑生成：含 404 的示例文章、
// 重复条目、缺少 rss/feed.xml），静态资源优先级高于 pages/sitemap.xml.js 的
// 函数路由，导致线上一直拿到这份旧快照。
// 这里开一个纯动态的入口 /sitemap-dyn.xml，复用 sitemap.xml.js 的 getServerSideProps，
// 再由 edgeone.json 的 rewrite 把 /sitemap.xml 转过来，保证内容始终是实时生成的那份。
export { getServerSideProps } from './sitemap.xml'

export default function SitemapDyn() {
  return null
}
