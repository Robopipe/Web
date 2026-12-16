import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_plan_comparison_groups_rows_locales" ADD COLUMN "note" varchar;
  ALTER TABLE "pages_blocks_plan_comparison_groups" ADD COLUMN "addon" boolean DEFAULT false;
  ALTER TABLE "_pages_v_blocks_plan_comparison_groups_rows_locales" ADD COLUMN "note" varchar;
  ALTER TABLE "_pages_v_blocks_plan_comparison_groups" ADD COLUMN "addon" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_plan_comparison_groups_rows_locales" DROP COLUMN "note";
  ALTER TABLE "pages_blocks_plan_comparison_groups" DROP COLUMN "addon";
  ALTER TABLE "_pages_v_blocks_plan_comparison_groups_rows_locales" DROP COLUMN "note";
  ALTER TABLE "_pages_v_blocks_plan_comparison_groups" DROP COLUMN "addon";`)
}
