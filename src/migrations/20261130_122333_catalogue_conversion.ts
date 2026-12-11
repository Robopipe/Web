import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" ADD COLUMN "measurement_catalogue_conversion_name" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "measurement_catalogue_conversion_value" numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" DROP COLUMN "measurement_catalogue_conversion_name";
  ALTER TABLE "site_settings" DROP COLUMN "measurement_catalogue_conversion_value";`)
}
