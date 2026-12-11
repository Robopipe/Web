import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "case_study_common_sections" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "case_study_common" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "case_study_common_locales" (
  	"related_heading" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "case_study_common_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer
  );
  
  ALTER TABLE "case_studies_locales" ADD COLUMN "process" jsonb;
  ALTER TABLE "_case_studies_v_locales" ADD COLUMN "version_process" jsonb;
  ALTER TABLE "case_study_common_sections" ADD CONSTRAINT "case_study_common_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_study_common"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_study_common_locales" ADD CONSTRAINT "case_study_common_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_study_common"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_study_common_rels" ADD CONSTRAINT "case_study_common_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."case_study_common"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_study_common_rels" ADD CONSTRAINT "case_study_common_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "case_study_common_sections_order_idx" ON "case_study_common_sections" USING btree ("_order");
  CREATE INDEX "case_study_common_sections_parent_id_idx" ON "case_study_common_sections" USING btree ("_parent_id");
  CREATE INDEX "case_study_common_sections_locale_idx" ON "case_study_common_sections" USING btree ("_locale");
  CREATE UNIQUE INDEX "case_study_common_locales_locale_parent_id_unique" ON "case_study_common_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "case_study_common_rels_order_idx" ON "case_study_common_rels" USING btree ("order");
  CREATE INDEX "case_study_common_rels_parent_idx" ON "case_study_common_rels" USING btree ("parent_id");
  CREATE INDEX "case_study_common_rels_path_idx" ON "case_study_common_rels" USING btree ("path");
  CREATE INDEX "case_study_common_rels_pages_id_idx" ON "case_study_common_rels" USING btree ("pages_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "case_study_common_sections" CASCADE;
  DROP TABLE "case_study_common" CASCADE;
  DROP TABLE "case_study_common_locales" CASCADE;
  DROP TABLE "case_study_common_rels" CASCADE;
  ALTER TABLE "case_studies_locales" DROP COLUMN "process";
  ALTER TABLE "_case_studies_v_locales" DROP COLUMN "version_process";`)
}
