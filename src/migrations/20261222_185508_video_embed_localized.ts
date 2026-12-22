import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/*
 * The `video` field of the `videoEmbed` block becomes localized, so a Czech page can show
 * another video than the English one. Payload moves the column `video_id` from the block
 * tables into new `_locales` tables.
 *
 * Data: `up` copies the current video of every block (pages and versions) into every locale
 * before it drops the old column. No page loses its video in any language.
 * `down` writes the Czech video (default locale) back into the old column, or the English one
 * when Czech is empty, before it drops the `_locales` tables.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "pages_blocks_video_embed_locales" (
  	"video_id" integer,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_video_embed_locales" (
  	"video_id" integer,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "pages_blocks_video_embed" DROP CONSTRAINT "pages_blocks_video_embed_video_id_videos_id_fk";
  
  ALTER TABLE "_pages_v_blocks_video_embed" DROP CONSTRAINT "_pages_v_blocks_video_embed_video_id_videos_id_fk";
  
  DROP INDEX "pages_blocks_video_embed_video_idx";
  DROP INDEX "_pages_v_blocks_video_embed_video_idx";
  ALTER TABLE "pages_blocks_video_embed_locales" ADD CONSTRAINT "pages_blocks_video_embed_locales_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_video_embed_locales" ADD CONSTRAINT "pages_blocks_video_embed_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_video_embed"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_video_embed_locales" ADD CONSTRAINT "_pages_v_blocks_video_embed_locales_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_video_embed_locales" ADD CONSTRAINT "_pages_v_blocks_video_embed_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_video_embed"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_video_embed_video_idx" ON "pages_blocks_video_embed_locales" USING btree ("video_id","_locale");
  CREATE UNIQUE INDEX "pages_blocks_video_embed_locales_locale_parent_id_unique" ON "pages_blocks_video_embed_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_video_embed_locales_parent_id_idx" ON "pages_blocks_video_embed_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_video_embed_video_idx" ON "_pages_v_blocks_video_embed_locales" USING btree ("video_id","_locale");
  CREATE UNIQUE INDEX "_pages_v_blocks_video_embed_locales_locale_parent_id_unique" ON "_pages_v_blocks_video_embed_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_video_embed_locales_parent_id_idx" ON "_pages_v_blocks_video_embed_locales" USING btree ("_parent_id");
  INSERT INTO "pages_blocks_video_embed_locales" ("video_id", "_locale", "_parent_id")
    SELECT b."video_id", l."locale", b."id"
    FROM "pages_blocks_video_embed" b
    CROSS JOIN unnest(enum_range(NULL::"_locales")) AS l("locale")
    WHERE b."video_id" IS NOT NULL;
  INSERT INTO "_pages_v_blocks_video_embed_locales" ("video_id", "_locale", "_parent_id")
    SELECT b."video_id", l."locale", b."id"
    FROM "_pages_v_blocks_video_embed" b
    CROSS JOIN unnest(enum_range(NULL::"_locales")) AS l("locale")
    WHERE b."video_id" IS NOT NULL;
  ALTER TABLE "pages_blocks_video_embed" DROP COLUMN "video_id";
  ALTER TABLE "_pages_v_blocks_video_embed" DROP COLUMN "video_id";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_video_embed" ADD COLUMN "video_id" integer;
  ALTER TABLE "_pages_v_blocks_video_embed" ADD COLUMN "video_id" integer;
  UPDATE "pages_blocks_video_embed" b SET "video_id" = (
    SELECT l."video_id" FROM "pages_blocks_video_embed_locales" l
    WHERE l."_parent_id" = b."id" AND l."video_id" IS NOT NULL
    ORDER BY (l."_locale" = 'cs') DESC LIMIT 1
  );
  UPDATE "_pages_v_blocks_video_embed" b SET "video_id" = (
    SELECT l."video_id" FROM "_pages_v_blocks_video_embed_locales" l
    WHERE l."_parent_id" = b."id" AND l."video_id" IS NOT NULL
    ORDER BY (l."_locale" = 'cs') DESC LIMIT 1
  );
  ALTER TABLE "pages_blocks_video_embed_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_video_embed_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "pages_blocks_video_embed_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_video_embed_locales" CASCADE;
  ALTER TABLE "pages_blocks_video_embed" ADD CONSTRAINT "pages_blocks_video_embed_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_video_embed" ADD CONSTRAINT "_pages_v_blocks_video_embed_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "pages_blocks_video_embed_video_idx" ON "pages_blocks_video_embed" USING btree ("video_id");
  CREATE INDEX "_pages_v_blocks_video_embed_video_idx" ON "_pages_v_blocks_video_embed" USING btree ("video_id");`)
}
