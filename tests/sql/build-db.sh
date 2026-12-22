#!/usr/bin/env bash
# Shared by tests/sql/run.sh and scripts/db/gen-live-check.sh: build a scratch Postgres database with
# every migration applied in dependency order. Source this file; it defines apply() and build_db().
#
# Two migration tracks exist and depend on each other:
#   supabase/migrations/*.sql   applied by the Supabase/Lovable pipeline, in version order
#   drizzle/migrations/000*.sql applied separately (Lovable's LOVABLE_DB_MIGRATION_URL); the early
#                               files create router_metrics/router_interfaces, while later files mirror
#                               canonical Supabase migrations or perform cross-track cleanup.
# So: foundational drizzle files run just before DRIZZLE_BEFORE; Supabase files run in version order;
# standalone cleanup migrations run after all Supabase files. Selecting by version keeps dependencies clear.

DRIZZLE_BEFORE=20261024000000   # first supabase migration that uses a drizzle-created table
ROLE_AWARE_FROM=20261025000000  # role-aware RLS + MFA; `--before` stops short of this

apply() { sed -E 's/CREATE EXTENSION IF NOT EXISTS pg_cron;//' "$1" | psql -q -d "$DB" -v ON_ERROR_STOP=1 -f -; }   # pg_cron not needed here

# migration_order [--before]: the files to apply, in order, one per line.
migration_order() {
  local bad; bad=$(ls supabase/migrations | grep -vE '^[0-9]{14}_.+\.sql$' || true)
  if [[ -n "$bad" ]]; then echo "migration file names must be <14-digit version>_name.sql; offending: $bad" >&2; return 1; fi
  local drizzle_done=0 f v d
  for f in $(ls supabase/migrations/*.sql | sort); do
    v=$(basename "$f" | cut -c1-14)
    if [[ "${1:-}" == "--before" && $((10#$v)) -ge $((10#$ROLE_AWARE_FROM)) ]]; then break; fi
    if [[ $drizzle_done -eq 0 && $((10#$v)) -ge $((10#$DRIZZLE_BEFORE)) ]]; then
      for d in drizzle/migrations/000[0-3]_*.sql drizzle/migrations/0004_bind_portal_assets_owner.sql; do echo "$d"; done; drizzle_done=1
    fi
    echo "$f"
  done
  if [[ $drizzle_done -eq 0 ]]; then
    for d in drizzle/migrations/000[0-3]_*.sql drizzle/migrations/0004_bind_portal_assets_owner.sql; do echo "$d"; done
  fi

  # Late drizzle pass. The sign-in throttle drop (0004_remove_login_throttle) ran
  # live after 20261105000000_login_abuse_protection created the function, but the
  # drizzle track is applied BEFORE the supabase migrations here, so re-run it after.
  # Later Drizzle entries mirror Supabase migrations and are supplied by their canonical
  # Supabase files; these two entries are cleanup-only and must run after those files.
  echo drizzle/migrations/0004_remove_login_throttle.sql
  if [[ "${1:-}" != "--before" ]]; then
    echo drizzle/migrations/0007_mood_boost_user_ids_unbound.sql
    echo drizzle/migrations/0017_unbound_application_actor_ids.sql
    echo drizzle/migrations/0018_portal_status_otp_challenges.sql
    echo drizzle/migrations/0019_restrict_portal_status_otp_access.sql
  fi
}

# init_db <name>: empty database with the Supabase stub (auth/storage/roles) installed.
init_db() {
  DB="$1"
  psql -q -d postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
  psql -q -d "$DB" -v ON_ERROR_STOP=1 -f tests/sql/00_supabase_stub.sql
}

# build_db <name> [--before]: fresh database with every migration applied in dependency order.
build_db() {
  local order f
  order=$(migration_order "${2:-}") || return 1
  init_db "$1"
  for f in $order; do apply "$f"; done
}
