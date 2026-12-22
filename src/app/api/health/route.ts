/**
 * Liveness check for the Docker HEALTHCHECK (perf audit 2026-12-21, issue 3). It answers 200
 * when the Node server handles requests. It reads nothing: no database, no Payload, no
 * cache. A slow or lost database must not mark the container unhealthy, because Coolify then
 * keeps the old container or restarts the new one.
 */
export const dynamic = 'force-dynamic'

export function GET(): Response {
  return new Response('ok', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}
