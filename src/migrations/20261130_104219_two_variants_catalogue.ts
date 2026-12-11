import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_leads_kind" AS ENUM('inquiry', 'catalogue');
  CREATE TABLE "pages_blocks_feature_grid_features_points" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "pages_blocks_catalogue_form" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_catalogue_form_locales" (
  	"heading" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_feature_grid_features_points" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_catalogue_form" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_catalogue_form_locales" (
  	"heading" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "leads" ALTER COLUMN "name" DROP NOT NULL;
  ALTER TABLE "leads" ALTER COLUMN "message" DROP NOT NULL;
  ALTER TABLE "pages_blocks_pricing_table_tiers_locales" ADD COLUMN "photo_price" varchar;
  ALTER TABLE "pages_blocks_plan_comparison" ADD COLUMN "is_variant_comparison" boolean DEFAULT false;
  ALTER TABLE "pages_blocks_plan_comparison_locales" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_pricing_table_tiers_locales" ADD COLUMN "photo_price" varchar;
  ALTER TABLE "_pages_v_blocks_plan_comparison" ADD COLUMN "is_variant_comparison" boolean DEFAULT false;
  ALTER TABLE "_pages_v_blocks_plan_comparison_locales" ADD COLUMN "text" varchar;
  ALTER TABLE "leads" ADD COLUMN "kind" "enum_leads_kind" DEFAULT 'inquiry';
  ALTER TABLE "leads" ADD COLUMN "newsletter_consent_given" boolean DEFAULT false;
  ALTER TABLE "leads" ADD COLUMN "newsletter_consent_given_at" timestamp(3) with time zone;
  ALTER TABLE "leads" ADD COLUMN "newsletter_consent_text" varchar;
  ALTER TABLE "leads" ADD COLUMN "catalogue_sent_at" timestamp(3) with time zone;
  ALTER TABLE "site_settings_locales" ADD COLUMN "catalogue_file_id" integer;
  ALTER TABLE "site_settings_locales" ADD COLUMN "catalogue_email_subject" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "catalogue_email_body" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "catalogue_newsletter_consent_text" varchar;
  ALTER TABLE "pages_blocks_feature_grid_features_points" ADD CONSTRAINT "pages_blocks_feature_grid_features_points_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_feature_grid_features"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_catalogue_form" ADD CONSTRAINT "pages_blocks_catalogue_form_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_catalogue_form_locales" ADD CONSTRAINT "pages_blocks_catalogue_form_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_catalogue_form"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_feature_grid_features_points" ADD CONSTRAINT "_pages_v_blocks_feature_grid_features_points_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_feature_grid_features"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catalogue_form" ADD CONSTRAINT "_pages_v_blocks_catalogue_form_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catalogue_form_locales" ADD CONSTRAINT "_pages_v_blocks_catalogue_form_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_catalogue_form"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_feature_grid_features_points_order_idx" ON "pages_blocks_feature_grid_features_points" USING btree ("_order");
  CREATE INDEX "pages_blocks_feature_grid_features_points_parent_id_idx" ON "pages_blocks_feature_grid_features_points" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_feature_grid_features_points_locale_idx" ON "pages_blocks_feature_grid_features_points" USING btree ("_locale");
  CREATE INDEX "pages_blocks_catalogue_form_order_idx" ON "pages_blocks_catalogue_form" USING btree ("_order");
  CREATE INDEX "pages_blocks_catalogue_form_parent_id_idx" ON "pages_blocks_catalogue_form" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_catalogue_form_path_idx" ON "pages_blocks_catalogue_form" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_catalogue_form_locales_locale_parent_id_unique" ON "pages_blocks_catalogue_form_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_feature_grid_features_points_order_idx" ON "_pages_v_blocks_feature_grid_features_points" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_feature_grid_features_points_parent_id_idx" ON "_pages_v_blocks_feature_grid_features_points" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_feature_grid_features_points_locale_idx" ON "_pages_v_blocks_feature_grid_features_points" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_catalogue_form_order_idx" ON "_pages_v_blocks_catalogue_form" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_catalogue_form_parent_id_idx" ON "_pages_v_blocks_catalogue_form" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_catalogue_form_path_idx" ON "_pages_v_blocks_catalogue_form" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_catalogue_form_locales_locale_parent_id_uniq" ON "_pages_v_blocks_catalogue_form_locales" USING btree ("_locale","_parent_id");
  ALTER TABLE "site_settings_locales" ADD CONSTRAINT "site_settings_locales_catalogue_file_id_media_id_fk" FOREIGN KEY ("catalogue_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "site_settings_catalogue_catalogue_file_idx" ON "site_settings_locales" USING btree ("catalogue_file_id","_locale");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_feature_grid_features_points" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_catalogue_form" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_catalogue_form_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_feature_grid_features_points" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_catalogue_form" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_catalogue_form_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "pages_blocks_feature_grid_features_points" CASCADE;
  DROP TABLE "pages_blocks_catalogue_form" CASCADE;
  DROP TABLE "pages_blocks_catalogue_form_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_feature_grid_features_points" CASCADE;
  DROP TABLE "_pages_v_blocks_catalogue_form" CASCADE;
  DROP TABLE "_pages_v_blocks_catalogue_form_locales" CASCADE;
  ALTER TABLE "site_settings_locales" DROP CONSTRAINT "site_settings_locales_catalogue_file_id_media_id_fk";
  
  DROP INDEX "site_settings_catalogue_catalogue_file_idx";
  ALTER TABLE "leads" ALTER COLUMN "name" SET NOT NULL;
  ALTER TABLE "leads" ALTER COLUMN "message" SET NOT NULL;
  ALTER TABLE "pages_blocks_pricing_table_tiers_locales" DROP COLUMN "photo_price";
  ALTER TABLE "pages_blocks_plan_comparison" DROP COLUMN "is_variant_comparison";
  ALTER TABLE "pages_blocks_plan_comparison_locales" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_pricing_table_tiers_locales" DROP COLUMN "photo_price";
  ALTER TABLE "_pages_v_blocks_plan_comparison" DROP COLUMN "is_variant_comparison";
  ALTER TABLE "_pages_v_blocks_plan_comparison_locales" DROP COLUMN "text";
  ALTER TABLE "leads" DROP COLUMN "kind";
  ALTER TABLE "leads" DROP COLUMN "newsletter_consent_given";
  ALTER TABLE "leads" DROP COLUMN "newsletter_consent_given_at";
  ALTER TABLE "leads" DROP COLUMN "newsletter_consent_text";
  ALTER TABLE "leads" DROP COLUMN "catalogue_sent_at";
  ALTER TABLE "site_settings_locales" DROP COLUMN "catalogue_file_id";
  ALTER TABLE "site_settings_locales" DROP COLUMN "catalogue_email_subject";
  ALTER TABLE "site_settings_locales" DROP COLUMN "catalogue_email_body";
  ALTER TABLE "site_settings_locales" DROP COLUMN "catalogue_newsletter_consent_text";
  DROP TYPE "public"."enum_leads_kind";`)
}
