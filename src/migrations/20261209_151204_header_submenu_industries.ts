import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { writeFooterSolutions, writeSolutionsMenu } from '../seed/solutionsMenu'

/**
 * Issue #70, round 2. The schema part only adds columns and the footer_rels table:
 * - submenu links get an optional image and anchor (industry cards, /obory#food),
 * - a submenu item gets an optional link at the bottom ("Všechny obory"),
 * - the footer gets solutionsExtra (production-type pages in the "Řešení" column).
 * The data part writes the "Řešení" submenu in cs and en: from scratch on a database without
 * a submenu, or as an upgrade of the round 1 submenu. Then it fills an empty solutionsExtra.
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_header_nav_items_more_link_type" AS ENUM('internal', 'external');
  CREATE TABLE "footer_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer
  );
  
  ALTER TABLE "header_nav_items_groups_links" ADD COLUMN "anchor" varchar;
  ALTER TABLE "header_nav_items_groups_links" ADD COLUMN "image_id" integer;
  ALTER TABLE "header_nav_items" ADD COLUMN "more_link_type" "enum_header_nav_items_more_link_type" DEFAULT 'internal';
  ALTER TABLE "header_nav_items" ADD COLUMN "more_link_page_id" integer;
  ALTER TABLE "header_nav_items" ADD COLUMN "more_link_new_tab" boolean DEFAULT false;
  ALTER TABLE "header_nav_items_locales" ADD COLUMN "more_link_label" varchar;
  ALTER TABLE "header_nav_items_locales" ADD COLUMN "more_link_url" varchar;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "footer_rels_order_idx" ON "footer_rels" USING btree ("order");
  CREATE INDEX "footer_rels_parent_idx" ON "footer_rels" USING btree ("parent_id");
  CREATE INDEX "footer_rels_path_idx" ON "footer_rels" USING btree ("path");
  CREATE INDEX "footer_rels_pages_id_idx" ON "footer_rels" USING btree ("pages_id");
  ALTER TABLE "header_nav_items_groups_links" ADD CONSTRAINT "header_nav_items_groups_links_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_nav_items" ADD CONSTRAINT "header_nav_items_more_link_page_id_pages_id_fk" FOREIGN KEY ("more_link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "header_nav_items_groups_links_image_idx" ON "header_nav_items_groups_links" USING btree ("image_id");
  CREATE INDEX "header_nav_items_more_link_more_link_page_idx" ON "header_nav_items" USING btree ("more_link_page_id");`)

  for (const line of await writeSolutionsMenu(payload, req)) payload.logger.info(line)
  payload.logger.info(await writeFooterSolutions(payload, req))
}

/** Drops the new columns and table. The submenu keeps its groups, the cards lose images. */

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "footer_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "footer_rels" CASCADE;
  ALTER TABLE "header_nav_items_groups_links" DROP CONSTRAINT "header_nav_items_groups_links_image_id_media_id_fk";
  
  ALTER TABLE "header_nav_items" DROP CONSTRAINT "header_nav_items_more_link_page_id_pages_id_fk";
  
  DROP INDEX "header_nav_items_groups_links_image_idx";
  DROP INDEX "header_nav_items_more_link_more_link_page_idx";
  ALTER TABLE "header_nav_items_groups_links" DROP COLUMN "anchor";
  ALTER TABLE "header_nav_items_groups_links" DROP COLUMN "image_id";
  ALTER TABLE "header_nav_items" DROP COLUMN "more_link_type";
  ALTER TABLE "header_nav_items" DROP COLUMN "more_link_page_id";
  ALTER TABLE "header_nav_items" DROP COLUMN "more_link_new_tab";
  ALTER TABLE "header_nav_items_locales" DROP COLUMN "more_link_label";
  ALTER TABLE "header_nav_items_locales" DROP COLUMN "more_link_url";
  DROP TYPE "public"."enum_header_nav_items_more_link_type";`)
}
