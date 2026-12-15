/**
 * 取文章的站内可访问路径。
 * 优先用已经算好的 href（含 POST_URL_PREFIX、分类映射和 .html 伪静态后缀），
 * 没有 href 时才退回 slug 拼相对路径，避免丢掉 .html 变成另一条路由。
 * @param {*} post
 * @returns {string}
 */
export function postPath(post) {
  const href = (post?.href ?? '').toString().trim()
  if (href) {
    return href.startsWith('/') ? href : `/${href}`
  }
  const slug = (post?.slug ?? '').toString().trim()
  if (!slug) {
    return '/'
  }
  return slug.startsWith('/') ? slug : `/${slug}`
}

export default postPath
