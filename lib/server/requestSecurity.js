import { createHash } from 'node:crypto'

const attempts = new Map()
const trustsProxy = () =>
  process.env.VERCEL === '1' ||
  process.env.VERCEL === 'true' ||
  process.env.TRUST_PROXY === 'true'

/** Local fallback; a trusted reverse proxy must overwrite forwarded IP headers. */
export function allowPasswordAttempt(req, now = Date.now()) {
  const forwarded = req.headers?.['x-forwarded-for']
  const trustProxy = trustsProxy()
  const ip =
    trustProxy && forwarded
      ? String(Array.isArray(forwarded) ? forwarded[0] : forwarded)
          .split(',')[0]
          .trim()
      : req.socket?.remoteAddress || 'unknown'
  const key = createHash('sha256').update(ip).digest('hex')
  for (const [id, value] of attempts) {
    // Fixed windows retain insertion order, so unexpired entries end the scan.
    if (value.expires > now) break
    attempts.delete(id)
  }
  const record = attempts.get(key) || { count: 0, expires: now + 60000 }
  if (record.count >= 20) return false
  // Keep memory bounded without allowing a burst of new addresses to lock out
  // every visitor. Map insertion order tracks the oldest active window.
  if (!attempts.has(key) && attempts.size >= 10000) {
    attempts.delete(attempts.keys().next().value)
  }
  record.count++
  attempts.set(key, record)
  return true
}

/** 去掉端口后比较 host；IPv6 字面量（[::1]:8080）同样适用。 */
const stripPort = host => String(host).toLowerCase().replace(/:\d+$/, '')

/**
 * 同源校验：只比对 host，协议按「http 与 https 等价」处理。
 *
 * EdgeOne Makers 这类平台上，请求从平台内网以明文 HTTP 进入函数，
 * req.socket.encrypted 恒为 false。原先按 socket 猜协议会拼出
 * http://blog.i5dy.com，与浏览器发来的 https://blog.i5dy.com 永远不等，
 * 于是 /api/post/unlock 一律 403，加密文章在线上等于打不开。
 *
 * 放宽的只有协议这一维：跨站请求的 host 不同，仍然会被拒绝；
 * 而非浏览器客户端本就不带 Origin（见上面 early return），
 * 这条检查从来不是它们的第一道防线。
 */
export function isSameOriginRequest(req) {
  const origin = req.headers?.origin
  if (!origin) return true // Non-browser clients still need the password/token.
  try {
    const trusted = trustsProxy()
    // Only a configured trusted proxy may supply the external host.
    // It must overwrite (not append to) headers received from the client.
    const host =
      (trusted && req.headers['x-forwarded-host']) || req.headers.host
    if (typeof origin !== 'string' || typeof host !== 'string') return false
    if (!host || /[\s,/@\\?#]/.test(host)) return false
    const parsed = new URL(origin)
    if (
      !['http:', 'https:'].includes(parsed.protocol) ||
      parsed.origin !== origin
    )
      return false
    return stripPort(parsed.host) === stripPort(host)
  } catch {
    return false
  }
}
