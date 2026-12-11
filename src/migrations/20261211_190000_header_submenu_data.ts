import { MigrateUpArgs } from '@payloadcms/db-postgres'

import { writeFooterSolutions, writeSolutionsMenu } from '../seed/solutionsMenu'

/**
 * Issue #70: data part of 20261209_151204_header_submenu_industries. It writes the "Řešení"
 * submenu in cs and en: from scratch on a database without a submenu, or as an upgrade of the
 * round 1 submenu. Then it fills an empty footer solutionsExtra.
 *
 * The local API reads the current config, so this migration must stay after the last schema
 * migration. Add new schema migrations before it only if they do not touch pages, header or
 * footer. Otherwise move this migration to the end again.
 */

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  for (const line of await writeSolutionsMenu(payload, req)) payload.logger.info(line)
  payload.logger.info(await writeFooterSolutions(payload, req))
}

/** Data only. The down migration of 20261209_151204_header_submenu_industries drops the columns. */
export async function down(): Promise<void> {}
