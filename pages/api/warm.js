import BLOG from '@/blog.config'
import { fetchGlobalAllData } from '@/lib/db/SiteDataApi'
import { normalizeRevalidationPath } from '@/lib/server/revalidation'

export const config = { maxDuration: 120 }

/** Pages every visitor lands on first; keep them at the head of the queue. */
const CORE_PATHS = ['/', '/archive', '/search']
const DEFAULT_LIMIT = 30
const MAX_LIMIT = 200
const DEFAULT_CONCURRENCY = 6
const MAX_CONCURRENCY = 8
const REQUEST_TIMEOUT_MS = 20000
const MAX_ATTEMPTS = 2
const RETRY_DELAY_MS = 1500
/** Stay well inside maxDuration so the response can still be written. */
const DEADLINE_MS = 100000

/**
 * Three auth channels are accepted and any single one of them is enough:
 * `Authorization: Bearer` header, `x-warm-token` header, `?token=` query.
 * They used to be ranked, with Bearer winning outright — so a webhook sender
 * that attaches its own Authorization header (EdgeOne sends the 密钥令牌 as
 * `Bearer <secret>`) silently shadowed a perfectly valid query token and the
 * call came back 401. Any-match keeps both callers working (2026-12-21).
 */
const readTokens = req => {
  const auth = String(req.headers.authorization || '')
  return [
    auth.startsWith('Bearer ') ? auth.slice(7) : '',
    String(req.headers['x-warm-token'] || ''),
    String(req.query?.token || '')
  ].filter(Boolean)
}

const byPublishDayDesc = (a, b) =>
  String(b.publishDay || '').localeCompare(String(a.publishDay || ''))

/**
 * Warm order matters more than completeness: home, then archive, then the
 * newest posts, because EdgeOne drops the whole edge cache on every deploy.
 */
async function collectWarmPaths() {
  const data = await fetchGlobalAllData({ locale: BLOG.LANG, from: 'warm' })
  const posts = (data.allPages || [])
    .filter(
      post =>
        post.type === 'Post' &&
        post.status === 'Published' &&
        !post.password &&
        typeof post.href === 'string' &&
        post.href
    )
    .sort(byPublishDayDesc)

  const paths = []
  const seen = new Set()
  for (const value of [...CORE_PATHS, ...posts.map(post => post.href)]) {
    const path = normalizeRevalidationPath(value)
    if (path && !seen.has(path)) {
      seen.add(path)
      paths.push(path)
    }
  }
  return paths
}

async function warmAttempt(origin, path, timeout) {
  const started = Date.now()
  try {
    const response = await fetch(origin + path, {
      headers: {
        'user-agent': 'NotionNext-Warm/1.0',
        accept: 'text/html,application/xhtml+xml'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeout)
    })
    // Drain the body so the edge layer finishes writing the cache entry.
    await response.arrayBuffer().catch(() => null)
    return {
      status: response.status,
      ok: response.status === 200 || response.status === 304,
      ms: Date.now() - started
    }
  } catch (error) {
    return {
      status: 0,
      ok: false,
      ms: Date.now() - started,
      error: error?.name || 'Error'
    }
  }
}

/**
 * A freshly deployed origin occasionally hangs on the first hit, so a single
 * attempt leaves the page cold; a retry almost always lands on a warm worker.
 */
async function warmOne(origin, path, deadline) {
  let result = null
  let attempts = 0
  while (attempts < MAX_ATTEMPTS) {
    const remaining = deadline - Date.now()
    if (remaining < 1000) break
    attempts++
    result = await warmAttempt(
      origin,
      path,
      Math.max(1000, Math.min(REQUEST_TIMEOUT_MS, remaining))
    )
    // Only transient failures are worth a second try; 4xx is a real answer.
    if (result.ok || (result.status && result.status < 500)) break
    if (attempts < MAX_ATTEMPTS)
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS))
  }
  return {
    path,
    status: result?.status ?? 0,
    ok: Boolean(result?.ok),
    attempts,
    ms: result?.ms ?? 0,
    error: result?.error
  }
}

/**
 * Populate the edge cache after a deployment. Every new deploy invalidates the
 * EdgeOne edge cache, so the first visitor pays the origin cost unless the
 * pages are fetched proactively. Trigger by webhook (`deployment.succeeded`)
 * or manually: GET /api/warm?token=...&limit=30&from=0
 */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return res
      .status(405)
      .json({ ok: false, message: 'Method Not Allowed. Use GET or POST.' })
  }

  const token = process.env.WARM_TOKEN
  if (!token)
    return res
      .status(503)
      .json({ ok: false, message: 'Warming is disabled: WARM_TOKEN not set' })
  if (!readTokens(req).includes(token))
    return res.status(401).json({ ok: false, message: 'Unauthorized' })

  const body = req.body && typeof req.body === 'object' ? req.body : {}
  const query = req.query || {}
  const pick = key => (body[key] !== undefined ? body[key] : query[key])
  const toInt = (value, fallback) => {
    const parsed = Number.parseInt(value, 10)
    return Number.isFinite(parsed) ? parsed : fallback
  }

  const limit = Math.min(
    MAX_LIMIT,
    Math.max(1, toInt(pick('limit'), DEFAULT_LIMIT))
  )
  const from = Math.max(0, toInt(pick('from'), 0))
  const concurrency = Math.min(
    MAX_CONCURRENCY,
    Math.max(1, toInt(pick('concurrency'), DEFAULT_CONCURRENCY))
  )

  const rawPaths = pick('paths')
  let requested = null
  if (rawPaths !== undefined) {
    const list = Array.isArray(rawPaths) ? rawPaths : [rawPaths]
    if (!list.length || list.length > MAX_LIMIT)
      return res
        .status(400)
        .json({ ok: false, message: `paths must contain 1-${MAX_LIMIT} items` })
    requested = list.map(normalizeRevalidationPath)
    if (requested.some(path => !path))
      return res
        .status(400)
        .json({ ok: false, message: 'paths must be local page paths' })
  }

  const origin = (
    process.env.WARM_ORIGIN ||
    `https://${req.headers['x-forwarded-host'] || req.headers.host || ''}`
  ).replace(/\/+$/, '')
  if (!/^https?:\/\/[^/]+$/i.test(origin))
    return res
      .status(500)
      .json({ ok: false, message: 'Cannot resolve the public origin' })

  try {
    const all = requested || (await collectWarmPaths())
    const targets = all.slice(from, from + limit)
    const nextFrom = from + targets.length >= all.length ? null : from + targets.length

    if (!targets.length)
      return res.status(200).json({
        ok: true,
        origin,
        total: all.length,
        warmed: 0,
        failed: [],
        nextFrom: null,
        message: 'Nothing left to warm'
      })

    const deadline = Date.now() + DEADLINE_MS
    const results = []
    let cursor = 0
    const workers = Array.from(
      { length: Math.min(concurrency, targets.length) },
      async () => {
        while (cursor < targets.length && Date.now() < deadline) {
          const path = targets[cursor++]
          results.push(await warmOne(origin, path, deadline))
        }
      }
    )
    await Promise.all(workers)

    const failed = results.filter(result => !result.ok)
    const warmed = results.length - failed.length
    const slowest = results.reduce((max, item) => Math.max(max, item.ms), 0)

    return res.status(200).json({
      ok: failed.length === 0,
      origin,
      total: all.length,
      warmed,
      failed: failed.map(({ path, status, error }) => ({ path, status, error })),
      nextFrom,
      skipped: targets.length - results.length,
      slowestMs: slowest,
      message: `Warmed ${warmed}/${targets.length} paths from offset ${from}`
    })
  } catch (error) {
    console.error(
      '[Warm] Failed to collect pages',
      error instanceof Error ? error.name : 'Error'
    )
    return res
      .status(503)
      .json({ ok: false, message: 'Failed to collect pages; retry later' })
  }
}
