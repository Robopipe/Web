/**
 * Per-instance rate limit by key (usually the client IP). Enough on Cloud Run with
 * min-instances=1 and low form volume. Each form action keeps its own limiter.
 */
export const createRateLimiter = ({ windowMs, max }: { windowMs: number; max: number }) => {
  const hits = new Map<string, number[]>()
  return (key: string, now: number = Date.now()): boolean => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
    if (recent.length >= max) {
      hits.set(key, recent)
      return true
    }
    recent.push(now)
    hits.set(key, recent)
    return false
  }
}

/** Client IP from the proxy header. `unknown` shares one bucket for requests without it. */
export const clientIp = (headerList: Headers): string =>
  headerList.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
