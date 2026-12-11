import { createHash } from 'node:crypto'
import fs from 'node:fs'

import { expect, test } from '@playwright/test'

import { catalogueSourceHash, distFiles } from '../../catalogue/sourceHash'

/**
 * Issue #69, S1: the site must serve the catalogue of the current texts. Two checks per language:
 * 1. The built PDF comes from the current catalogue sources (`pnpm catalogue:build` after a text change).
 * 2. `/api/catalogue/{locale}` serves exactly the built PDF (`pnpm catalogue:upload` after the build).
 * Admin data (prices, references, contact) is not part of the fingerprint.
 * A checkout without a build (no catalogue/dist) skips the test.
 */
for (const locale of ['cs', 'en'] as const) {
  test(`${locale}: the served catalogue is the PDF built from the current texts`, async ({
    request,
  }) => {
    const { pdf, source } = distFiles(locale)
    test.skip(!fs.existsSync(pdf), 'No built catalogue: run pnpm catalogue:build first.')

    const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex')

    expect(
      fs.existsSync(source) ? fs.readFileSync(source, 'utf8').trim() : 'no fingerprint',
      'catalogue texts changed after the build: run pnpm catalogue:build',
    ).toBe(catalogueSourceHash(locale))

    const response = await request.get(`/api/catalogue/${locale}`)
    expect(response.status()).toBe(200)
    expect(
      sha256(await response.body()),
      'the site serves another PDF than the build: run pnpm catalogue:upload',
    ).toBe(sha256(fs.readFileSync(pdf)))
  })
}
