/**
 * 站点内置主题清单
 *
 * 值来自仓库 themes/ 下的目录名。此前由 next.config.js 扫描目录后通过
 * publicRuntimeConfig 下发，页面读取 next/config 会打印弃用警告，故改为静态模块。
 * 新增/删除主题目录时，记得同步这里的清单。
 */
export const THEMES = [
  'claude',
  'commerce',
  'editorial',
  'endspace',
  'example',
  'fukasawa',
  'fuwari',
  'game',
  'gitbook',
  'heo',
  'hexo',
  'landing',
  'magzine',
  'matery',
  'medium',
  'movie',
  'nav',
  'next',
  'nobelium',
  'opc',
  'photo',
  'plog',
  'proxio',
  'simple',
  'starter',
  'tangly',
  'thoughtlite',
  'typography',
  'xuhome'
]

export default THEMES
