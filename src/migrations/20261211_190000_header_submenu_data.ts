import { MigrateUpArgs } from '@payloadcms/db-postgres'

/**
 * Issue #70: the data part of 20261209_151204_header_submenu_industries (the "Řešení" submenu
 * in cs and en, then an empty footer solutionsExtra).
 *
 * Issue #81: the data moved to the content migration 20261211_01_header_submenu_data
 * (src/content-migrations). A local API call in a schema migration reads the config of the
 * current commit, so it fails as soon as a later schema migration adds a column to a table it
 * reads (production on 2026-12-11). This migration stays as a no-op: production already ran it.
 */

export async function up(_args: MigrateUpArgs): Promise<void> {}

/** Data only. The down migration of 20261209_151204_header_submenu_industries drops the columns. */
export async function down(): Promise<void> {}
