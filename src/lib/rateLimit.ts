/**
 * Per-process rate limit by key (the client IP, or a recipient address). The limit resets
 * on each deploy. That is enough at the current form volume. Each form action keeps its own
 * limiter.
 *
 * Memory stays bounded (audit 2026-12-21, issue 2): once per window the limiter drops keys
 * without a hit inside the window, and above `maxKeys` it drops the least recently used key.
 */
export const createRateLimiter = ({
  windowMs,
  max,
  maxKeys = 10_000,
}: {
  windowMs: number
  max: number
  maxKeys?: number
}) => {
  // Map order is the order of the last hit, oldest first: each hit re-inserts its key.
  const hits = new Map<string, number[]>()
  let lastSweep = 0

  const sweep = (now: number) => {
    lastSweep = now
    for (const [key, times] of hits) {
      if (now - times[times.length - 1] >= windowMs) hits.delete(key)
    }
  }

  const limiter = (key: string, now: number = Date.now()): boolean => {
    if (now - lastSweep >= windowMs) sweep(now)
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
    hits.delete(key)
    if (recent.length >= max) {
      hits.set(key, recent)
      return true
    }
    recent.push(now)
    hits.set(key, recent)
    while (hits.size > maxKeys) {
      const oldest = hits.keys().next().value
      if (oldest === undefined) break
      hits.delete(oldest)
    }
    return false
  }
  /** Number of keys in memory (for tests). */
  limiter.size = () => hits.size
  return limiter
}

/**
 * Client IP behind the reverse proxy (audit 2026-12-21, issue 2).
 *
 * robopipe.io runs behind exactly one proxy, the Traefik of Coolify, and the container port is
 * not public. Traefik always appends the address of its TCP peer to `X-Forwarded-For`. With its
 * default settings it first drops the value that the client sent. With
 * `forwardedHeaders.insecure` or broad `trustedIPs` it keeps that value in front. So only the
 * right-most entry is a value that the client cannot choose. Never use the first entry.
 * `trustedHops` is the number of proxies in front of the app. Raise it when a CDN or a second
 * proxy comes in front of Traefik.
 *
 * Without `X-Forwarded-For` the function uses `X-Real-Ip`, else `unknown`, which puts all
 * such requests into one bucket.
 */
export const clientIp = (headerList: Headers, trustedHops = 1): string => {
  const forwarded = (headerList.get('x-forwarded-for') ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  if (forwarded.length) return forwarded[Math.max(0, forwarded.length - trustedHops)]
  return headerList.get('x-real-ip')?.trim() || 'unknown'
}
