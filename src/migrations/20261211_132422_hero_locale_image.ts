import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_hero_image_style" AS ENUM('cover', 'window');
  CREATE TYPE "public"."enum__pages_v_blocks_hero_image_style" AS ENUM('cover', 'window');
  ALTER TABLE "pages_blocks_hero" ADD COLUMN "image_style" "enum_pages_blocks_hero_image_style" DEFAULT 'cover';
  ALTER TABLE "pages_blocks_hero_locales" ADD COLUMN "locale_image_id" integer;
  ALTER TABLE "_pages_v_blocks_hero" ADD COLUMN "image_style" "enum__pages_v_blocks_hero_image_style" DEFAULT 'cover';
  ALTER TABLE "_pages_v_blocks_hero_locales" ADD COLUMN "locale_image_id" integer;
  ALTER TABLE "pages_blocks_hero_locales" ADD CONSTRAINT "pages_blocks_hero_locales_locale_image_id_media_id_fk" FOREIGN KEY ("locale_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_hero_locales" ADD CONSTRAINT "_pages_v_blocks_hero_locales_locale_image_id_media_id_fk" FOREIGN KEY ("locale_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "pages_blocks_hero_locale_image_idx" ON "pages_blocks_hero_locales" USING btree ("locale_image_id","_locale");
  CREATE INDEX "_pages_v_blocks_hero_locale_image_idx" ON "_pages_v_blocks_hero_locales" USING btree ("locale_image_id","_locale");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_hero_locales" DROP CONSTRAINT "pages_blocks_hero_locales_locale_image_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_hero_locales" DROP CONSTRAINT "_pages_v_blocks_hero_locales_locale_image_id_media_id_fk";
  
  DROP INDEX "pages_blocks_hero_locale_image_idx";
  DROP INDEX "_pages_v_blocks_hero_locale_image_idx";
  ALTER TABLE "pages_blocks_hero" DROP COLUMN "image_style";
  ALTER TABLE "pages_blocks_hero_locales" DROP COLUMN "locale_image_id";
  ALTER TABLE "_pages_v_blocks_hero" DROP COLUMN "image_style";
  ALTER TABLE "_pages_v_blocks_hero_locales" DROP COLUMN "locale_image_id";
  DROP TYPE "public"."enum_pages_blocks_hero_image_style";
  DROP TYPE "public"."enum__pages_v_blocks_hero_image_style";`)
}
