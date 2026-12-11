import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_text_media_links_link_type" AS ENUM('internal', 'external');
  CREATE TYPE "public"."enum_pages_blocks_text_media_media_position" AS ENUM('right', 'left', 'wide');
  CREATE TYPE "public"."enum_pages_blocks_text_media_media_style" AS ENUM('window', 'shadow', 'plain');
  CREATE TYPE "public"."enum_pages_blocks_text_media_items_style" AS ENUM('cards', 'steps');
  CREATE TYPE "public"."enum_pages_blocks_text_media_background" AS ENUM('white', 'tinted');
  CREATE TYPE "public"."enum__pages_v_blocks_text_media_links_link_type" AS ENUM('internal', 'external');
  CREATE TYPE "public"."enum__pages_v_blocks_text_media_media_position" AS ENUM('right', 'left', 'wide');
  CREATE TYPE "public"."enum__pages_v_blocks_text_media_media_style" AS ENUM('window', 'shadow', 'plain');
  CREATE TYPE "public"."enum__pages_v_blocks_text_media_items_style" AS ENUM('cards', 'steps');
  CREATE TYPE "public"."enum__pages_v_blocks_text_media_background" AS ENUM('white', 'tinted');
  CREATE TABLE "pages_blocks_text_media_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_pages_blocks_text_media_links_link_type" DEFAULT 'internal',
  	"link_page_id" integer,
  	"link_new_tab" boolean DEFAULT false
  );
  
  CREATE TABLE "pages_blocks_text_media_links_locales" (
  	"link_label" varchar,
  	"link_url" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_text_media_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "pages_blocks_text_media_items_locales" (
  	"image_id" integer,
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_text_media" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"media_position" "enum_pages_blocks_text_media_media_position" DEFAULT 'right',
  	"media_style" "enum_pages_blocks_text_media_media_style" DEFAULT 'window',
  	"items_style" "enum_pages_blocks_text_media_items_style" DEFAULT 'cards',
  	"background" "enum_pages_blocks_text_media_background" DEFAULT 'white',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_text_media_locales" (
  	"heading" varchar,
  	"content" jsonb,
  	"media_id" integer,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_text_media_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"link_type" "enum__pages_v_blocks_text_media_links_link_type" DEFAULT 'internal',
  	"link_page_id" integer,
  	"link_new_tab" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_text_media_links_locales" (
  	"link_label" varchar,
  	"link_url" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_text_media_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_text_media_items_locales" (
  	"image_id" integer,
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_text_media" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"media_position" "enum__pages_v_blocks_text_media_media_position" DEFAULT 'right',
  	"media_style" "enum__pages_v_blocks_text_media_media_style" DEFAULT 'window',
  	"items_style" "enum__pages_v_blocks_text_media_items_style" DEFAULT 'cards',
  	"background" "enum__pages_v_blocks_text_media_background" DEFAULT 'white',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_text_media_locales" (
  	"heading" varchar,
  	"content" jsonb,
  	"media_id" integer,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "pages_blocks_contact_form_locales" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_contact_form_locales" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_text_media_links" ADD CONSTRAINT "pages_blocks_text_media_links_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_text_media_links" ADD CONSTRAINT "pages_blocks_text_media_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_text_media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_text_media_links_locales" ADD CONSTRAINT "pages_blocks_text_media_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_text_media_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_text_media_items" ADD CONSTRAINT "pages_blocks_text_media_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_text_media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_text_media_items_locales" ADD CONSTRAINT "pages_blocks_text_media_items_locales_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_text_media_items_locales" ADD CONSTRAINT "pages_blocks_text_media_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_text_media_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_text_media" ADD CONSTRAINT "pages_blocks_text_media_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_text_media_locales" ADD CONSTRAINT "pages_blocks_text_media_locales_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_text_media_locales" ADD CONSTRAINT "pages_blocks_text_media_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_text_media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text_media_links" ADD CONSTRAINT "_pages_v_blocks_text_media_links_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text_media_links" ADD CONSTRAINT "_pages_v_blocks_text_media_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_text_media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text_media_links_locales" ADD CONSTRAINT "_pages_v_blocks_text_media_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_text_media_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text_media_items" ADD CONSTRAINT "_pages_v_blocks_text_media_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_text_media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text_media_items_locales" ADD CONSTRAINT "_pages_v_blocks_text_media_items_locales_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text_media_items_locales" ADD CONSTRAINT "_pages_v_blocks_text_media_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_text_media_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text_media" ADD CONSTRAINT "_pages_v_blocks_text_media_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text_media_locales" ADD CONSTRAINT "_pages_v_blocks_text_media_locales_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text_media_locales" ADD CONSTRAINT "_pages_v_blocks_text_media_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_text_media"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_text_media_links_order_idx" ON "pages_blocks_text_media_links" USING btree ("_order");
  CREATE INDEX "pages_blocks_text_media_links_parent_id_idx" ON "pages_blocks_text_media_links" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_text_media_links_link_link_page_idx" ON "pages_blocks_text_media_links" USING btree ("link_page_id");
  CREATE UNIQUE INDEX "pages_blocks_text_media_links_locales_locale_parent_id_uniqu" ON "pages_blocks_text_media_links_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_text_media_items_order_idx" ON "pages_blocks_text_media_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_text_media_items_parent_id_idx" ON "pages_blocks_text_media_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_text_media_items_image_idx" ON "pages_blocks_text_media_items_locales" USING btree ("image_id","_locale");
  CREATE UNIQUE INDEX "pages_blocks_text_media_items_locales_locale_parent_id_uniqu" ON "pages_blocks_text_media_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_text_media_order_idx" ON "pages_blocks_text_media" USING btree ("_order");
  CREATE INDEX "pages_blocks_text_media_parent_id_idx" ON "pages_blocks_text_media" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_text_media_path_idx" ON "pages_blocks_text_media" USING btree ("_path");
  CREATE INDEX "pages_blocks_text_media_media_idx" ON "pages_blocks_text_media_locales" USING btree ("media_id","_locale");
  CREATE UNIQUE INDEX "pages_blocks_text_media_locales_locale_parent_id_unique" ON "pages_blocks_text_media_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_text_media_links_order_idx" ON "_pages_v_blocks_text_media_links" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_text_media_links_parent_id_idx" ON "_pages_v_blocks_text_media_links" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_text_media_links_link_link_page_idx" ON "_pages_v_blocks_text_media_links" USING btree ("link_page_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_text_media_links_locales_locale_parent_id_un" ON "_pages_v_blocks_text_media_links_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_text_media_items_order_idx" ON "_pages_v_blocks_text_media_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_text_media_items_parent_id_idx" ON "_pages_v_blocks_text_media_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_text_media_items_image_idx" ON "_pages_v_blocks_text_media_items_locales" USING btree ("image_id","_locale");
  CREATE UNIQUE INDEX "_pages_v_blocks_text_media_items_locales_locale_parent_id_un" ON "_pages_v_blocks_text_media_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_text_media_order_idx" ON "_pages_v_blocks_text_media" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_text_media_parent_id_idx" ON "_pages_v_blocks_text_media" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_text_media_path_idx" ON "_pages_v_blocks_text_media" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_text_media_media_idx" ON "_pages_v_blocks_text_media_locales" USING btree ("media_id","_locale");
  CREATE UNIQUE INDEX "_pages_v_blocks_text_media_locales_locale_parent_id_unique" ON "_pages_v_blocks_text_media_locales" USING btree ("_locale","_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "pages_blocks_text_media_links" CASCADE;
  DROP TABLE "pages_blocks_text_media_links_locales" CASCADE;
  DROP TABLE "pages_blocks_text_media_items" CASCADE;
  DROP TABLE "pages_blocks_text_media_items_locales" CASCADE;
  DROP TABLE "pages_blocks_text_media" CASCADE;
  DROP TABLE "pages_blocks_text_media_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_text_media_links" CASCADE;
  DROP TABLE "_pages_v_blocks_text_media_links_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_text_media_items" CASCADE;
  DROP TABLE "_pages_v_blocks_text_media_items_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_text_media" CASCADE;
  DROP TABLE "_pages_v_blocks_text_media_locales" CASCADE;
  ALTER TABLE "pages_blocks_contact_form_locales" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_contact_form_locales" DROP COLUMN "text";
  DROP TYPE "public"."enum_pages_blocks_text_media_links_link_type";
  DROP TYPE "public"."enum_pages_blocks_text_media_media_position";
  DROP TYPE "public"."enum_pages_blocks_text_media_media_style";
  DROP TYPE "public"."enum_pages_blocks_text_media_items_style";
  DROP TYPE "public"."enum_pages_blocks_text_media_background";
  DROP TYPE "public"."enum__pages_v_blocks_text_media_links_link_type";
  DROP TYPE "public"."enum__pages_v_blocks_text_media_media_position";
  DROP TYPE "public"."enum__pages_v_blocks_text_media_media_style";
  DROP TYPE "public"."enum__pages_v_blocks_text_media_items_style";
  DROP TYPE "public"."enum__pages_v_blocks_text_media_background";`)
}
