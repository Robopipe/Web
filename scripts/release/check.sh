#!/usr/bin/env bash
# Pre-merge check (issue #81): the Coolify deploy of HEAD against a copy of production.
#
# 1. A worktree of BASE (the commit production runs, default origin/master) migrates a new
#    local database and restores a REST backup of production into it (scripts/prod-copy).
#    Without a backup it seeds the database instead (less real: fewer pages than production).
# 2. The Docker build of HEAD runs exactly as in Coolify: git archive (only committed files),
#    BuildKit secrets, --network host, no cache for the builder stage. The build runs
#    scripts/deploy/migrate.mjs (schema + content migrations) and then next build.
# 3. The database must then have every schema and content migration of HEAD.
# 4. With --smoke the image starts against the copy and the main pages must answer 200.
#
# Usage:
#   scripts/release/check.sh --backup=<dir> [--base=origin/master] [--head=HEAD] [--smoke] [--keep]
#   scripts/release/check.sh --fresh-backup ...   (needs SEED_REMOTE_EMAIL, SEED_REMOTE_PASSWORD)
#   scripts/release/check.sh --seed ...           (no production data)
#
# Environment:
#   CHECK_PG_ADMIN_URL  Postgres URL with CREATEDB right, database "postgres"
#                       (example: postgres://robopipe_local:pw@localhost:5432/postgres)
#   CHECK_DB_HOST       host of that Postgres as seen from the Docker build
#                       (colima: 192.168.5.2, Docker Desktop: host.docker.internal, CI: localhost)
#   DOCKER_CONTEXT      as usual (for example colima-build). The script never switches it.
#   CHECK_GCS_BUCKET    bucket name for the build. Coolify builds with GCS_BUCKET, which turns on
#                       the storage plugin and its media fields (issue #102), so the check does
#                       the same with check-placeholder-bucket. The build only computes URLs from
#                       the name and never connects to the bucket. A content migration that
#                       uploads a file needs GCS_CREDENTIALS, so with --seed (every content
#                       migration runs) the default is empty: plugin off. schema-env-check.sh
#                       covers the schema in that case.
set -euo pipefail

BASE=origin/master HEAD_REF=HEAD BACKUP= FRESH=0 SEED=0 SMOKE=0 KEEP=0
for a in "$@"; do
  case $a in
    --base=*) BASE=${a#*=} ;;
    --head=*) HEAD_REF=${a#*=} ;;
    --backup=*) BACKUP=${a#*=} ;;
    --fresh-backup) FRESH=1 ;;
    --seed) SEED=1 ;;
    --smoke) SMOKE=1 ;;
    --keep) KEEP=1 ;;
    *) echo "Unknown argument: $a" >&2; exit 2 ;;
  esac
done
: "${CHECK_PG_ADMIN_URL:?Set CHECK_PG_ADMIN_URL (Postgres URL with CREATEDB, database postgres)}"
: "${CHECK_DB_HOST:?Set CHECK_DB_HOST (Postgres host as seen from the Docker build)}"
if [ -z "$BACKUP" ] && [ $FRESH = 0 ] && [ $SEED = 0 ]; then
  echo "Give --backup=<dir>, --fresh-backup or --seed." >&2; exit 2
fi

REPO=$(git rev-parse --show-toplevel)
PNPM=(pnpm); command -v pnpm >/dev/null || PNPM=(npx -y pnpm@10.24.0)
STAMP=$(date +%Y%m%d%H%M%S)
DB=rp_check_$STAMP
WORK=$(mktemp -d "${TMPDIR:-/tmp}/rp-check.XXXXXX")
BASE_DIR=$WORK/base
TAG=robopipe-web:check-$STAMP
ADMIN_URL=$CHECK_PG_ADMIN_URL
DB_URL_LOCAL=${ADMIN_URL%/*}/$DB
DB_URL_DOCKER=$(node -e 'const u=new URL(process.argv[1]); u.hostname=process.argv[2]; u.pathname="/"+process.argv[3]; console.log(u.toString())' "$ADMIN_URL" "$CHECK_DB_HOST" "$DB")
BASE_SHA=$(git rev-parse "$BASE") HEAD_SHA=$(git rev-parse "$HEAD_REF")
say() { printf '\n[check] %s\n' "$*"; }

cleanup() {
  if [ $KEEP = 1 ]; then
    say "kept: database $DB, worktree $BASE_DIR, image $TAG"
    return
  fi
  docker rm -f "rp-check-$STAMP" >/dev/null 2>&1 || true
  docker image rm "$TAG" >/dev/null 2>&1 || true
  psql "$ADMIN_URL" -qc "drop database if exists $DB" >/dev/null 2>&1 || true
  git -C "$REPO" worktree remove --force "$BASE_DIR" >/dev/null 2>&1 || true
}
trap cleanup EXIT

say "base $BASE ($BASE_SHA), head $HEAD_REF ($HEAD_SHA), database $DB"

# Schema in every build environment (issue #102). Needs node_modules of head in this checkout.
if [ "$HEAD_SHA" = "$(git -C "$REPO" rev-parse HEAD)" ] && [ -d "$REPO/node_modules" ]; then
  say "0/4 schema with and without GCS_BUCKET"
  "$REPO/scripts/release/schema-env-check.sh"
else
  echo "[check] WARNING: schema-env-check skipped (head is not this checkout or no node_modules)"
fi
psql "$ADMIN_URL" -qc "create database $DB"

say "1/4 production copy at base"
git -C "$REPO" worktree add --detach "$BASE_DIR" "$BASE_SHA" >/dev/null
(cd "$BASE_DIR" && "${PNPM[@]}" install --frozen-lockfile >"$WORK/install.log" 2>&1) || { tail -20 "$WORK/install.log"; exit 1; }
export PAYLOAD_SECRET=check-secret NEXT_PUBLIC_SERVER_URL=http://localhost:3000 PAYLOAD_MIGRATING=true
(cd "$BASE_DIR" && DATABASE_URL=$DB_URL_LOCAL "${PNPM[@]}" payload migrate </dev/null | tail -3)
if [ $SEED = 1 ]; then
  (cd "$BASE_DIR" && DATABASE_URL=$DB_URL_LOCAL "${PNPM[@]}" seed </dev/null | tail -2)
else
  if [ $FRESH = 1 ]; then
    BACKUP=$WORK/backup
    node "$REPO/scripts/prod-copy/backup.mjs" "$BACKUP"
  fi
  (cd "$BASE_DIR" && DATABASE_URL=$DB_URL_LOCAL "${PNPM[@]}" exec tsx "$REPO/scripts/prod-copy/restore.ts" --backup="$BACKUP" </dev/null | tail -1)
fi
# A copy must never carry a dev row: production does not have one either.
psql "$DB_URL_LOCAL" -qc "delete from payload_migrations where batch = -1"

say "2/4 Docker build of head as in Coolify"
DEFAULT_BUCKET=check-placeholder-bucket; [ $SEED = 0 ] || DEFAULT_BUCKET=
export DATABASE_URL=$DB_URL_DOCKER GCS_BUCKET=${CHECK_GCS_BUCKET-$DEFAULT_BUCKET} CONTENT_MIGRATIONS_ALLOW_MISSING=$SEED
[ -n "$GCS_BUCKET" ] || echo "[check] WARNING: build without GCS_BUCKET, unlike Coolify (storage plugin off)"
[ $SEED = 1 ] || CONTENT_MIGRATIONS_ALLOW_MISSING=
git -C "$REPO" archive --format=tar "$HEAD_SHA" | docker buildx build --progress=plain --network host \
  --secret id=DATABASE_URL,env=DATABASE_URL --secret id=PAYLOAD_SECRET,env=PAYLOAD_SECRET \
  --secret id=NEXT_PUBLIC_SERVER_URL,env=NEXT_PUBLIC_SERVER_URL --secret id=GCS_BUCKET,env=GCS_BUCKET \
  --secret id=CONTENT_MIGRATIONS_ALLOW_MISSING,env=CONTENT_MIGRATIONS_ALLOW_MISSING \
  --no-cache-filter builder --load -t "$TAG" - >"$WORK/build.log" 2>&1 || {
  grep -E '\[deploy-db\]|Content migrat|ERROR|Error|error' "$WORK/build.log" | tail -40
  say "FAILED: Docker build (full log $WORK/build.log)"; KEEP=1; exit 1
}
grep -E '\[deploy-db\]|Content migrated|Compiled|Generating static pages .*\(([0-9]+)/\1\)' "$WORK/build.log" | grep -v 'pending:' || true

say "3/4 every migration of head in the database"
missing=0
for f in $(git -C "$REPO" ls-tree --name-only "$HEAD_SHA" src/migrations/ | grep -E '\.(ts|js)$' | grep -v '/index\.'); do
  n=$(basename "$f"); n=${n%%.*}
  [ "$(psql "$DB_URL_LOCAL" -Atc "select count(*) from payload_migrations where name = '$n'")" = 1 ] || { echo "  schema missing: $n"; missing=1; }
done
for n in $(git -C "$REPO" show "$HEAD_SHA:src/content-migrations/index.ts" | grep -oE "name: '[^']+'" | cut -d"'" -f2); do
  [ "$(psql "$DB_URL_LOCAL" -Atc "select count(*) from content_migrations where name = '$n'")" = 1 ] || { echo "  content missing: $n"; missing=1; }
done
[ $missing = 0 ] || { say "FAILED: migrations missing after the build"; KEEP=1; exit 1; }
echo "  all schema and content migrations applied"

if [ $SMOKE = 1 ]; then
  say "4/4 smoke test of the image"
  docker run -d --name "rp-check-$STAMP" --network host -e PORT=3999 -e DATABASE_URL="$DB_URL_DOCKER" \
    -e PAYLOAD_SECRET=check-secret -e NEXT_PUBLIC_SERVER_URL=http://localhost:3999 \
    -e GCS_BUCKET=robopipe-payload-media "$TAG" >/dev/null
  ok=0
  for _ in $(seq 1 60); do curl -sf -o /dev/null http://localhost:3999/cs && { ok=1; break; }; sleep 2; done
  [ $ok = 1 ] || { docker logs "rp-check-$STAMP" | tail -20; say "FAILED: the image does not answer"; exit 1; }
  bad=0
  for p in /cs /en /cs/obory /cs/cenik /en/pricing /cs/robopipe-vision /cs/kamerova-kontrola-plechovych-dilu /cs/blog /llms.txt; do
    c=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:3999$p"); echo "  $c $p"; [ "$c" = 200 ] || bad=1
  done
  [ $bad = 0 ] || { say "FAILED: a page does not answer 200"; exit 1; }
else
  say "4/4 smoke test skipped (--smoke)"
fi
say "OK: head $HEAD_SHA deploys onto the copy of production at $BASE_SHA"
