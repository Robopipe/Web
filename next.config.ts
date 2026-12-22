import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'
import path from 'path'
import { fileURLToPath } from 'url'

import { securityHeaders } from './src/lib/securityHeaders'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

// 301 map from the old Webflow site to the new structure. The old site served
// English at unprefixed URLs and Czech under /cz. These run before the
// next-intl middleware, so sources stay unprefixed; specific /cz rules must
// precede the /cz catch-all (first match wins). Old /blog and /blog/:slug need
// no rules — the middleware's locale redirect resolves them.
const legacyRedirects = [
  // English
  { source: '/about', destination: '/en', permanent: true },
  { source: '/about-us', destination: '/en', permanent: true },
  { source: '/support', destination: '/en/contact', permanent: true },
  { source: '/gdpr', destination: '/en/privacy-policy', permanent: true },
  { source: '/terms-conditions', destination: '/en', permanent: true },
  { source: '/documentation', destination: 'https://docs.robopipe.io', permanent: true },
  {
    source: '/blog/3-ways-to-automate-your-labeling-with-robo-studio',
    destination: '/en/blog/automated-product-tagging',
    permanent: true,
  },
  // Czech
  { source: '/cz', destination: '/cs', permanent: true },
  { source: '/cz/support', destination: '/cs/kontakt', permanent: true },
  { source: '/cz/gdpr', destination: '/cs/ochrana-osobnich-udaju', permanent: true },
  { source: '/cz/blog', destination: '/cs/blog', permanent: true },
  {
    source: '/cz/blog/3-ways-to-automate-your-labeling-with-robo-studio',
    destination: '/cs/blog/automaticke-tagovani-produktu',
    permanent: true,
  },
  { source: '/cz/:path*', destination: '/cs', permanent: true },
]

// 301/308 map from the decommissioned Shopify store (shop.robopipe.io) to the new
// marketing site. These are host-scoped via `has` so they never touch robopipe.io,
// and use absolute destinations because they redirect cross-host. Requires
// shop.robopipe.io to point at this app and be added as one of its domains, otherwise
// the requests never reach this app. Specific product URLs first, then a catch-all
// that sweeps every other old Shopify path (/account, /pages/*, other collections…)
// to the homepage so nothing 404s or gets indexed as a duplicate.
const shopHost = [{ type: 'host' as const, value: 'shop.robopipe.io' }]
const shopRedirects = [
  {
    source: '/products/machine-vision-controller',
    has: shopHost,
    destination: 'https://robopipe.io/en/case-studies/ai-product-tagging',
    permanent: true,
  },
  {
    source: '/collections/all',
    has: shopHost,
    destination: 'https://robopipe.io/en/case-studies/ai-product-tagging',
    permanent: true,
  },
  {
    source: '/cart',
    has: shopHost,
    destination: 'https://robopipe.io/en/pricing',
    permanent: true,
  },
  { source: '/:path*', has: shopHost, destination: 'https://robopipe.io/en', permanent: true },
]

// Logos and icons keep their names across deploys, so a day in the browser
// cache is the limit (issue #40). Next.js gives them max-age=0 by default.
const iconPaths = [
  '/logo.svg',
  '/logo-white.svg',
  '/logo.png',
  '/favicon.ico',
  '/icon.svg',
  '/apple-icon.png',
  '/apple-touch-icon.png',
  '/apple-touch-icon-precomposed.png',
]
const iconHeaders = iconPaths.map((source) => ({
  source,
  headers: [
    { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
  ],
}))

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (see Dockerfile).
  output: 'standalone',
  // No `X-Powered-By: Next.js, Payload` header (withPayload respects this flag too).
  poweredByHeader: false,
  // Traefik (Coolify) compresses responses with brotli, zstd or gzip (compress middleware set
  // 2026-12-22). Next.js must not gzip first, or the proxy passes gzip through unchanged.
  compress: false,
  images: {
    // AVIF first, WebP for browsers without AVIF (perf audit 2026-12-21, issue 5). AVIF costs
    // more CPU on the first request of each size. The .next/cache volume keeps the result.
    formats: ['image/avif', 'image/webp'],
    // Keep optimised images for 30 days, not only for the source's max-age (issue #30).
    // A file replaced under the same name can show the old variant until then.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
    // Media is served straight from the public GCS bucket (payload.config.ts).
    remotePatterns: process.env.GCS_BUCKET
      ? [
          {
            protocol: 'https',
            hostname: 'storage.googleapis.com',
            pathname: `/${process.env.GCS_BUCKET}/**`,
          },
        ]
      : [],
  },
  // Shop rules first so the shop host is fully owned by them (incl. the catch-all)
  // and never falls through into the host-agnostic legacy rules.
  redirects: async () => [...shopRedirects, ...legacyRedirects],
  // iOS and many crawlers ask for /apple-touch-icon.png without reading the
  // <link rel="apple-touch-icon"> that points to src/app/apple-icon.png (issue #40).
  rewrites: async () => [
    { source: '/apple-touch-icon.png', destination: '/apple-icon.png' },
    { source: '/apple-touch-icon-precomposed.png', destination: '/apple-icon.png' },
  ],
  headers: async () => [{ source: '/:path*', headers: securityHeaders }, ...iconHeaders],
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(withNextIntl(nextConfig), { devBundleServerPackages: false })
