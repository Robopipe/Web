import { notFoundRewrite, toIndex, type KnownPaths, type KnownPathsIndex } from './knownPaths'

/** The proxy reloads the index at least this often. */
export const INDEX_TTL_MS = 60_000
/**
 * Before it answers 404, the proxy reloads an index older than this. So a page published a
 * moment ago is found, and a scan of random URLs reloads the index at most once in this time.
 */
export const MISS_REFRESH_MS = 5_000

/**
 * Proxy side of the known-path index (audit 2026-12-21, see `knownPaths.ts`). Returns a
 * function that gives the shared 404 path for an unknown document path, else null.
 *
 * It fails open: without a fresh index (the load failed or timed out) it returns null, and the
 * page answers as before. A failed load is retried after `MISS_REFRESH_MS`, not on each request.
 */
export const createNotFoundGate = (now: () => number = Date.now) => {
  let index: KnownPathsIndex | null = null
  let loadedAt = 0
  let lastAttempt = -Infinity
  let pending: Promise<void> | null = null

  const ensure = async (maxAge: number, load: () => Promise<KnownPaths>) => {
    if (index && now() - loadedAt < maxAge) return
    if (pending) return pending
    if (now() - lastAttempt < MISS_REFRESH_MS) return
    lastAttempt = now()
    pending = load()
      .then((paths) => {
        index = toIndex(paths)
        loadedAt = now()
      })
      .catch(() => {
        // Keep the old index. `fresh()` decides whether it is still usable.
      })
      .finally(() => {
        pending = null
      })
    return pending
  }

  const fresh = (): KnownPathsIndex | null =>
    index && now() - loadedAt < INDEX_TTL_MS ? index : null

  return async (pathname: string, load: () => Promise<KnownPaths>): Promise<string | null> => {
    await ensure(INDEX_TTL_MS, load)
    const first = fresh()
    if (!first || !notFoundRewrite(pathname, first)) return null
    await ensure(MISS_REFRESH_MS, load)
    const current = fresh()
    return current ? notFoundRewrite(pathname, current) : null
  }
}
