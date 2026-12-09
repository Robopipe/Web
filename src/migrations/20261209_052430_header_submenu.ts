import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { writeSolutionsMenu } from '../seed/solutionsMenu'

/**
 * Issue #70: submenu groups in the header global. The schema part only adds tables.
 * The data part puts the "Řešení" submenu into the header (cs and en), so the menu works
 * right after the deploy. It does nothing when a submenu already exists.
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_header_nav_items_groups_links_link_type" AS ENUM('internal', 'external');
  CREATE TABLE "header_nav_items_groups_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_header_nav_items_groups_links_link_type" DEFAULT 'internal',
  	"link_page_id" integer,
  	"link_new_tab" boolean DEFAULT false
  );
  
  CREATE TABLE "header_nav_items_groups_links_locales" (
  	"link_label" varchar NOT NULL,
  	"link_url" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "header_nav_items_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "header_nav_items_groups_locales" (
  	"title" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  ALTER TABLE "header_nav_items_groups_links" ADD CONSTRAINT "header_nav_items_groups_links_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_nav_items_groups_links" ADD CONSTRAINT "header_nav_items_groups_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_nav_items_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_nav_items_groups_links_locales" ADD CONSTRAINT "header_nav_items_groups_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_nav_items_groups_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_nav_items_groups" ADD CONSTRAINT "header_nav_items_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_nav_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_nav_items_groups_locales" ADD CONSTRAINT "header_nav_items_groups_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_nav_items_groups"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "header_nav_items_groups_links_order_idx" ON "header_nav_items_groups_links" USING btree ("_order");
  CREATE INDEX "header_nav_items_groups_links_parent_id_idx" ON "header_nav_items_groups_links" USING btree ("_parent_id");
  CREATE INDEX "header_nav_items_groups_links_link_link_page_idx" ON "header_nav_items_groups_links" USING btree ("link_page_id");
  CREATE UNIQUE INDEX "header_nav_items_groups_links_locales_locale_parent_id_uniqu" ON "header_nav_items_groups_links_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "header_nav_items_groups_order_idx" ON "header_nav_items_groups" USING btree ("_order");
  CREATE INDEX "header_nav_items_groups_parent_id_idx" ON "header_nav_items_groups" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "header_nav_items_groups_locales_locale_parent_id_unique" ON "header_nav_items_groups_locales" USING btree ("_locale","_parent_id");`)

  for (const line of await writeSolutionsMenu(payload, req)) payload.logger.info(line)
}

/** Drops the submenu tables. The old top-level items are not restored. */
export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "header_nav_items_groups_links" CASCADE;
  DROP TABLE "header_nav_items_groups_links_locales" CASCADE;
  DROP TABLE "header_nav_items_groups" CASCADE;
  DROP TABLE "header_nav_items_groups_locales" CASCADE;
  DROP TYPE "public"."enum_header_nav_items_groups_links_link_type";`)
}
