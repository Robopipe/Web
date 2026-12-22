/**
 * Security headers on every response, the admin and the API too (audit 2026-12-21, issue 1).
 *
 * Only this origin may frame the site: Payload live preview frames the site from the admin on
 * the same origin, and no other site can frame the admin (clickjacking). There is no full
 * script CSP on purpose: GTM and Google Ads load scripts from many hosts. HSTS has no
 * includeSubDomains, because other robopipe.io subdomains are not served by this app.
 */
export const securityHeaders: { key: string; value: string }[] = [
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
]
