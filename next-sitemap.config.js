const BLOG = require('./blog.config')

/**
 * 仅作兜底配置。
 * sitemap 由 /pages/sitemap.xml.js 动态生成（已按 Published 过滤 + 去重）。
 * 构建流程里的 post-build 已不再执行 next-sitemap，见 package.json。
 */
module.exports = {
  siteUrl: BLOG.LINK,
  changefreq: 'daily',
  priority: 0.7,
  generateRobotsTxt: false,
  sitemapSize: 7000,
  // NotionNext 模板自带的示例文章，不应被收录
  exclude: [
    '/guide*',
    '*/guide*',
    '/invisible*',
    '*/invisible*',
    '/example-*',
    '*/example-*',
    '/15.html',
    '/rss/*'
  ]
}
