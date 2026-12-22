import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/*
 * The `video` field of the `videoEmbed` block becomes localized, so a Czech page can show
 * another video than the English one. Payload reads the video from new `_locales` tables.
 *
 * Expand step of expand and contract (issue #104). Coolify runs this migration before
 * `next build`, and the old container keeps running on the new schema. If the build fails,
 * the old code stays live. So this migration keeps the old column `video_id` with its data
 * and its foreign key:
 * - `up` copies the video of every block (pages and versions) into every locale.
 * - The old code writes a block as delete and insert. The delete removes the `_locales` rows
 *   (on delete cascade). A trigger copies `video_id` of a new block row into every locale,
 *   so a page that the old code saves keeps its video in the new code.
 * - The new code does not write `video_id`. Its rows have NULL there, so the trigger skips them.
 *   In dev mode Payload pushes the schema and drops `video_id`. The trigger reads the column
 *   through to_jsonb, so it then does nothing instead of failing.
 * - Only the old index on `video_id` goes, because the new index on `_locales` has its name.
 * A later migration (another pull request) drops the triggers and the old column.
 *
 * `down` writes the Czech video (or the English one when Czech is empty) into `video_id`,
 * drops the triggers and the `_locales` tables, and restores the old index.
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
  CREATE FUNCTION "video_embed_legacy_to_locales"() RETURNS trigger LANGUAGE plpgsql AS $fn$
  DECLARE
    legacy integer := (to_jsonb(NEW) ->> 'video_id')::integer;
  BEGIN
    IF legacy IS NOT NULL THEN
      EXECUTE format(
        'INSERT INTO %I ("video_id", "_locale", "_parent_id")
         SELECT $1, l, $2 FROM unnest(enum_range(NULL::"_locales")) AS l
         ON CONFLICT ("_locale", "_parent_id") DO NOTHING',
        TG_TABLE_NAME || '_locales'
      ) USING legacy, NEW."id";
    END IF;
    RETURN NEW;
  END
  $fn$;
  CREATE TRIGGER "video_embed_legacy_to_locales" AFTER INSERT ON "pages_blocks_video_embed"
    FOR EACH ROW EXECUTE FUNCTION "video_embed_legacy_to_locales"();
  CREATE TRIGGER "video_embed_legacy_to_locales" AFTER INSERT ON "_pages_v_blocks_video_embed"
    FOR EACH ROW EXECUTE FUNCTION "video_embed_legacy_to_locales"();`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   UPDATE "pages_blocks_video_embed" b SET "video_id" = (
    SELECT l."video_id" FROM "pages_blocks_video_embed_locales" l
    WHERE l."_parent_id" = b."id" AND l."video_id" IS NOT NULL
    ORDER BY (l."_locale" = 'cs') DESC LIMIT 1
  ) WHERE EXISTS (
    SELECT 1 FROM "pages_blocks_video_embed_locales" l
    WHERE l."_parent_id" = b."id" AND l."video_id" IS NOT NULL
  );
  UPDATE "_pages_v_blocks_video_embed" b SET "video_id" = (
    SELECT l."video_id" FROM "_pages_v_blocks_video_embed_locales" l
    WHERE l."_parent_id" = b."id" AND l."video_id" IS NOT NULL
    ORDER BY (l."_locale" = 'cs') DESC LIMIT 1
  ) WHERE EXISTS (
    SELECT 1 FROM "_pages_v_blocks_video_embed_locales" l
    WHERE l."_parent_id" = b."id" AND l."video_id" IS NOT NULL
  );
  DROP TRIGGER "video_embed_legacy_to_locales" ON "pages_blocks_video_embed";
  DROP TRIGGER "video_embed_legacy_to_locales" ON "_pages_v_blocks_video_embed";
  DROP FUNCTION "video_embed_legacy_to_locales"();
  DROP TABLE "pages_blocks_video_embed_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_video_embed_locales" CASCADE;
  CREATE INDEX "pages_blocks_video_embed_video_idx" ON "pages_blocks_video_embed" USING btree ("video_id");
  CREATE INDEX "_pages_v_blocks_video_embed_video_idx" ON "_pages_v_blocks_video_embed" USING btree ("video_id");`)
}
