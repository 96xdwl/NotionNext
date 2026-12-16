import fs from 'fs'

// retrigger
const file = 'next.config.js'
let source = fs.readFileSync(file, 'utf8')

const target = `        // 伪静态重写\n        {\n          source: '/:path*.html',\n          destination: '/:path*'\n        }`

if (!source.includes(target)) {
  console.log('already patched or not found, skip')
  process.exit(0)
}

source = source.replace(
  target + '\n',
  `        // 伪静态不再用 rewrite：.html 与无后缀只保留一种，由 getStaticProps 返回 301\n`
)

fs.writeFileSync(file, source)
console.log('rewrite dropped')
