import fs from 'fs'

const file = 'next.config.js'
let source = fs.readFileSync(file, 'utf8')

const target = `        // 伪静态重写\n        {\n          source: '/:path*.html',\n          destination: '/:path*'\n        }`

if (!source.includes(target)) {
  console.error('rewrite block not found, abort')
  process.exit(1)
}

source = source.replace(
  target + '\n',
  `        // 伪静态不再用 rewrite：.html 与无后缀只保留一种，由 getStaticProps 返回 301\n        // （见 lib/utils/postPath.js 的 getPseudoStaticRedirect）\n`
)

fs.writeFileSync(file, source)
console.log('rewrite dropped')
