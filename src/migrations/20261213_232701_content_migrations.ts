import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Issue #81: the collection content-migrations (applied content migrations, see
 * src/content-migrations/index.ts). SQL only.
 *
 * Baseline: production got the #69 content by hand on 2026-12-13 (release steps 4 to 9). There
 * the content migrations of #69 are marked as applied, so the deploy does not write them again
 * over later edits in the admin. Markers:
 * - 20261211_01_header_submenu_data: the schema migration 20261211_190000_header_submenu_data ran.
 * - 20261213_02 to _07: the pages robopipe-vision and kamerova-kontrola-plechovych-dilu exist
 *   (written by steps 4 and 7 of the same manual run).
 * A database without the markers (a copy from before #69, a new database) runs them all.
 */

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "content_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"log" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "content_migrations_id" integer;
  CREATE UNIQUE INDEX "content_migrations_name_idx" ON "content_migrations" USING btree ("name");
  CREATE INDEX "content_migrations_updated_at_idx" ON "content_migrations" USING btree ("updated_at");
  CREATE INDEX "content_migrations_created_at_idx" ON "content_migrations" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_content_migrations_fk" FOREIGN KEY ("content_migrations_id") REFERENCES "public"."content_migrations"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_content_migrations_id_idx" ON "payload_locked_documents_rels" USING btree ("content_migrations_id");`)

  await db.execute(sql`
  INSERT INTO "content_migrations" ("name", "log")
  SELECT n, 'baseline: #69 content written by hand on 2026-12-13'
  FROM unnest(ARRAY[
    '20261211_01_header_submenu_data',
    '20261213_02_vision_page',
    '20261213_03_solution_text_media',
    '20261213_04_page_images',
    '20261213_05_industry_pages',
    '20261213_06_case_study_sections',
    '20261213_07_two_variants'
  ]) AS n
  WHERE EXISTS (SELECT 1 FROM "pages_locales" WHERE "slug" = 'robopipe-vision')
    AND EXISTS (SELECT 1 FROM "pages_locales" WHERE "slug" = 'kamerova-kontrola-plechovych-dilu');`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "content_migrations" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "content_migrations" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_content_migrations_fk";
  
  DROP INDEX "payload_locked_documents_rels_content_migrations_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "content_migrations_id";`)
}
