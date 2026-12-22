# Release of robopipe.io

Issue #81. This page describes how a deploy changes the database and how to check a release
before the merge. The releases of 2026-12-11 to 2026-12-13 failed three times: a schema
migration used the local API too early, `payload migrate` ended without running, and manual
content seeds did not run after the deploy. The rules below prevent all three.

## How a deploy works

1. A merge into `master` starts Coolify. Coolify builds the `Dockerfile` with the production
   database as a build secret.
2. The build runs `node scripts/deploy/migrate.mjs`:
   - It stops when a schema migration uses the local API or `src/seed`.
   - It stops when `payload_migrations` has a `dev` row (batch -1). Payload would ask a
     question and hang.
   - It runs `payload migrate` with stdin closed and a 15 minute limit.
   - It checks in the database that every file in `src/migrations` ran, and that Payload
     printed its final `Done.` line. A silent run gets one retry, then the build stops.
   - It runs the content migrations (`src/content-migrations/run.ts`) and needs their final
     line `content-migrations: done`.
3. Only then does `next build` start. It prerenders the pages from the migrated database.
4. Coolify starts the new container.

The build stops with a line that starts with `[deploy-db] ERROR:` when the database step fails.
In that case `next build` did not run and the old container stays live.

## Rules for database changes

- Schema migrations (`src/migrations`) are SQL only. Create them with
  `pnpm payload migrate:create <name>`. Never call `payload.find`, `payload.update` or code
  from `src/seed` in them.
- Content that a release needs goes into a content migration, never into a manual seed after
  the deploy. A content migration runs once per database, after all schema migrations, and the
  collection `content-migrations` records it.
- Every content migration is idempotent: a second run with the same files changes nothing.
- Never edit, rename or reorder a content migration that production already ran. Add a new one.
- Files that a content migration reads live in `seed-assets/copy`, `seed-assets/img` or
  `seed-assets/vision`. The Docker build context includes these folders.
- Uploads keep their file name. A changed picture needs a new file name.
- Do not start Payload in dev mode against the production database. It writes a `dev` row.
- The schema must not depend on environment variables. Coolify builds with `GCS_BUCKET`, which
  turns on the storage plugin. `@payloadcms/storage-gcs` 3.97 then adds `media._objectKey`
  (issue #102). Define such fields in the collection itself, so that a migration created
  without the bucket has them too. `scripts/release/schema-env-check.sh` checks this. It runs
  in the GitHub Action and in step 0 of the pre-merge check.

## Add a content migration

1. Write the change as a function `apply…(client, { dryRun })` in `src/seed/`, like
   `src/seed/industryPages.ts`. It must return the list of changes and change nothing on a
   second run.
2. Add an entry at the end of `contentMigrations` in `src/content-migrations/index.ts`. Use a
   new name that starts with the date.
3. Run it on a local copy: `pnpm content:migrate --dry-run`, then `pnpm content:migrate`.
4. Run `pnpm content:migrate --status`. The new entry must show `applied`.
5. Run the pre-merge check.

`CONTENT_MIGRATIONS_ALLOW_MISSING=1` lets a seed with missing items pass. Use it only on a
database from `pnpm seed`, which has fewer pages than production. Never set it in Coolify.

## Pre-merge check

The check runs the Coolify deploy of the branch against a copy of production:

```sh
export CHECK_PG_ADMIN_URL=postgres://<user>:<password>@localhost:5432/postgres
export CHECK_DB_HOST=192.168.5.2          # colima. Docker Desktop: host.docker.internal
export SEED_REMOTE_EMAIL=<payload account> SEED_REMOTE_PASSWORD=<password>
scripts/release/check.sh --base=origin/master --head=HEAD --fresh-backup --smoke
```

- `--fresh-backup` reads production through the REST API (GET only, no personal data).
  `--backup=<dir>` uses an older backup. `--seed` uses a seeded database instead.
- The base worktree migrates a new database at the production commit and restores the backup
  with the same IDs (`scripts/prod-copy/restore.ts`).
- The Docker build of the head commit runs as in Coolify: `git archive`, BuildKit secrets,
  `--network host`, no cache for the builder stage, and `GCS_BUCKET=check-placeholder-bucket`
  (storage plugin on, no credentials, no access to a bucket). With `--seed` the bucket is
  empty, because content migrations would upload files. `CHECK_GCS_BUCKET` overrides it.
- After the build, every schema and content migration of the head must be in the database.
- `--smoke` starts the image and requests the main pages.
- `scripts/prod-copy/compare.ts` compares the text of a copy with the live site.

The GitHub Action `Release check` runs the same check on every pull request into `master`. With
the repository secrets `RELEASE_CHECK_PAYLOAD_EMAIL` and `RELEASE_CHECK_PAYLOAD_PASSWORD` it uses
a backup of production. Without them it uses a seeded database and shows a warning.

## Release steps

1. Run the pre-merge check with `--fresh-backup --smoke`. It must end with `[check] OK`.
2. Merge the pull request into `master`.
3. Watch the Coolify deployment (2 to 4 minutes). On failure, read the deployment log and find
   the `[deploy-db]` lines. Do not push empty commits.
4. Check the live site: the changed pages answer 200 and show the new content.
5. If the release changes the catalogue: `pnpm catalogue:build --base=https://robopipe.io
   --locale=all`, check `catalogue/dist/*.png`, then `pnpm catalogue:upload
   --remote=https://robopipe.io`. The catalogue needs a browser and the live site, so it is
   not a content migration.
6. Close the issue.

## Errors in the deployment log

| Log line | Cause | Action |
|---|---|---|
| `schema migrations must be SQL only` | A schema migration uses the local API or `src/seed` | Move the data part to a content migration |
| `payload_migrations has a dev row` | Payload ran in dev mode against the database | Check the schema, then `DELETE FROM payload_migrations WHERE batch = -1;` |
| `payload migrate twice incomplete` | `payload migrate` ended without running (2026-12-11) | Read the lines above it. Run the deploy again. If it repeats, run the pre-merge check |
| `payload migrate ended with exit code 1` | A schema migration failed | The error is above. Each migration has its own transaction |
| `Content migration … failed` | A content migration failed | The error follows. Earlier content migrations stay recorded |
| `items missing, nothing written` | The content does not match what the seed expects | Compare production with the copy (`scripts/prod-copy/compare.ts`) |

## Rollback

A revert of the merge brings back the code, but not the data. Schema migrations stay applied.
Content migrations stay recorded. Restore data from a REST backup or from a database backup
of the Coolify Postgres resource.
