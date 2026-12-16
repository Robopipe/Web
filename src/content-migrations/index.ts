import type { Payload } from 'payload'

/**
 * Content migrations (issue #81): content changes that a release needs, in run order. The
 * deploy runs them after all schema migrations (scripts/deploy/migrate.mjs, then
 * src/content-migrations/run.ts), so the local API always sees the full schema of this commit.
 *
 * Rules:
 * - Never edit or reorder an entry that is on production. Add a new entry at the end.
 * - Every `up` is idempotent: a second run with the same files changes nothing.
 * - Use the local API here, never in src/migrations. Schema migrations stay SQL only.
 * - Files come from seed-assets/ (copy, img, vision). The Docker build context includes them.
 * - Load the module inside `up` (dynamic import), so the list itself reads no files.
 *
 * The schema migration 20261213_232701_content_migrations marks the #69 entries as applied on a
 * database that already has them (production after the manual release of 2026-12-13).
 */
export type ContentReport = Record<string, string[]>

export type ContentMigration = {
  name: string
  up: (args: { payload: Payload; dryRun: boolean; allowMissing: boolean }) => Promise<ContentReport>
}

/**
 * Throws when a seed reports missing items: on production the content would be incomplete.
 * allowMissing (CONTENT_MIGRATIONS_ALLOW_MISSING=1) is only for a database from `pnpm seed`,
 * which has fewer pages than production. The deploy never sets it.
 */
const requireComplete = (report: ContentReport, allowMissing: boolean): ContentReport => {
  if (report.missing?.length && !allowMissing) {
    throw new Error(`items missing, nothing written: ${report.missing.join('; ')}`)
  }
  return report
}

export const contentMigrations: ContentMigration[] = [
  {
    // Data part of the schema migration 20261211_190000_header_submenu_data (issue #70).
    name: '20261211_01_header_submenu_data',
    up: async ({ payload, dryRun }) => {
      const { writeFooterSolutions, writeSolutionsMenu } = await import('../seed/solutionsMenu')
      const header = await writeSolutionsMenu(payload, undefined, { dryRun })
      if (dryRun) return { header, footer: ['solutionsExtra when empty (no dry run)'] }
      return { header, footer: [await writeFooterSolutions(payload)] }
    },
  },
  {
    // Release #69 step 4: page Robopipe Vision (was tmp/vision/upsertVisionPage.ts).
    name: '20261213_02_vision_page',
    up: async ({ payload, dryRun }) => {
      const { applyVisionPage } = await import('../seed/visionPage')
      return applyVisionPage(payload, { dryRun })
    },
  },
  {
    // Release #69 step 5: seed:solution-text-media.
    name: '20261213_03_solution_text_media',
    up: async ({ payload, dryRun }) => {
      const { applySolutionTextMedia } = await import('../seed/solutionTextMedia')
      return applySolutionTextMedia(payload, { dryRun })
    },
  },
  {
    // Release #69 step 6: seed:page-images.
    name: '20261213_04_page_images',
    up: async ({ payload, dryRun }) => {
      const { applyPageImages } = await import('../seed/pageImages')
      return applyPageImages(payload, { dryRun })
    },
  },
  {
    // Release #69 step 7: seed:industry-pages (Strojírenství instead of Logistika).
    name: '20261213_05_industry_pages',
    up: async ({ payload, dryRun }) => {
      const { applyIndustryPages } = await import('../seed/industryPages')
      return applyIndustryPages(payload, { dryRun })
    },
  },
  {
    // Release #69 step 8: seed:case-study-sections.
    name: '20261213_06_case_study_sections',
    up: async ({ payload, dryRun }) => {
      const { applyCaseStudySections } = await import('../seed/caseStudySections')
      return applyCaseStudySections(payload, { dryRun })
    },
  },
  {
    // Release #69 step 9: seed:two-variants (pricing, Vision add-on, catalogue form).
    name: '20261213_07_two_variants',
    up: async ({ payload, dryRun, allowMissing }) => {
      const { applyTwoVariants, readTwoVariantsCopy } = await import('../seed/twoVariants')
      const report = await applyTwoVariants(payload, readTwoVariantsCopy(), { dryRun, allowMissing })
      return requireComplete(report, allowMissing)
    },
  },
  {
    // Issue #86: Robopipe Vision on the pricing page as an add-on block, as in the catalogue.
    name: '20261216_01_pricing_vision_addon',
    up: async ({ payload, dryRun, allowMissing }) => {
      const { applyPricingVisionAddon, readPricingVisionAddonCopy } = await import(
        '../seed/pricingVisionAddon'
      )
      const report = await applyPricingVisionAddon(payload, readPricingVisionAddonCopy(), {
        dryRun,
        allowMissing,
      })
      return requireComplete(report, allowMissing)
    },
  },
]
