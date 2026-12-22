#!/usr/bin/env bash
# Schema check across environments (issue #102).
#
# Some plugins add fields only when an environment variable is set. @payloadcms/storage-gcs
# adds media._objectKey only with GCS_BUCKET. Production builds with the bucket, but schema
# migrations are generated locally without it. On 2026-12-22 the deploy failed in next build
# with "column media._objectkey does not exist".
#
# The check runs `payload migrate:create --skip-empty` once per environment in the list below.
# Payload compares the config with the snapshot of the last migration. A new file means that
# the schema in this environment differs from the migrations, so the check fails.
# It needs node_modules, but no database and no bucket access.
#
# Usage: scripts/release/schema-env-check.sh
set -euo pipefail

REPO=$(git rev-parse --show-toplevel)
cd "$REPO"
PNPM=(pnpm); command -v pnpm >/dev/null || PNPM=(npx -y pnpm@10.24.0)
KEEP=$(mktemp -d "${TMPDIR:-/tmp}/rp-schema-env.XXXXXX")
cp src/migrations/index.ts src/payload-types.ts "$KEEP/"
restore() {
  cp "$KEEP/index.ts" src/migrations/index.ts
  cp "$KEEP/payload-types.ts" src/payload-types.ts
  rm -f src/migrations/*_schema_env_probe.*
  rm -rf "$KEEP"
}
trap restore EXIT

# Environments that change the Payload config. Add a line when a new plugin reads one.
ENVS=(
  "GCS_BUCKET="
  "GCS_BUCKET=check-placeholder-bucket"
  "GCS_BUCKET=check-placeholder-bucket RESEND_API_KEY=re_check_placeholder"
)

bad=0
for e in "${ENVS[@]}"; do
  env $e PAYLOAD_MIGRATING=true PAYLOAD_SECRET=check-secret \
    DATABASE_URL=postgres://check:check@127.0.0.1:9/check NEXT_PUBLIC_SERVER_URL=http://localhost:3000 \
    "${PNPM[@]}" payload migrate:create schema_env_probe --skip-empty </dev/null >"$KEEP/out.log" 2>&1 || {
    cat "$KEEP/out.log"; echo "[schema-env] ERROR: payload migrate:create failed with: $e"; exit 1
  }
  probe=$(ls src/migrations/*_schema_env_probe.ts 2>/dev/null || true)
  if [ -n "$probe" ]; then
    echo "[schema-env] ERROR: the schema with '$e' differs from the migrations:"
    sed -n '/export async function up/,/^}/p' "$probe"
    rm -f src/migrations/*_schema_env_probe.*
    bad=1
  else
    echo "[schema-env] OK: $e"
  fi
done
if [ $bad = 1 ]; then
  echo "[schema-env] ERROR: create a migration that covers every environment above (docs/release.md)."
  exit 1
fi
