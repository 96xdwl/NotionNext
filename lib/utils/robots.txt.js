import fs from 'fs'

export function generateRobotsTxt(props) {
  const { siteInfo, NOTION_CONFIG } = props || {}
  const LINK = String(
    process.env.NEXT_PUBLIC_LINK ||
      NOTION_CONFIG?.LINK ||
      siteInfo?.link ||
      'https://tangly1024.com'
  ).replace(/\/+$/, '')
  const content = [
    '# *',
    'User-agent: *',
    'Allow: /',
    'Disallow: /*?theme=*',
    'Disallow: /api/',
    // 方案4 的边缘静态副本目录：与首页内容重复，且暴露构建细节，不让搜索引擎抓
    'Disallow: /__static/',
    // 构建诊断文件：仅排障用，不应被收录
    'Disallow: /__static-diag.txt',
    '',
    `# Host`,
    `Host: ${LINK}`,
    '',
    `# Sitemaps`,
    `Sitemap: ${LINK}/sitemap.xml`,
    ''
  ].join('\n')
  try {
    fs.mkdirSync('./public', { recursive: true })
    fs.writeFileSync('./public/robots.txt', content)
  } catch (error) {
    // 在vercel运行环境是只读的，这里会报错；
    // 但在vercel编译阶段、或VPS等其他平台这行代码会成功执行
  }
}
