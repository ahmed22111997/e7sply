#!/usr/bin/env bash
# Encrypted copy of the database: accounts (auth.users, auth.identities) and every table in "public".
# Needs: SUPABASE_DB_URL, SUPABASE_DB_PASSWORD, BACKUP_PASSPHRASE. Usage: backup.sh <output folder>
set -euo pipefail
umask 077
HERE=$(cd "$(dirname "$0")" && pwd); . "$HERE/lib.sh"
need SUPABASE_DB_URL; need SUPABASE_DB_PASSWORD; need_passphrase
OUT=${1:?output folder}; mkdir -p "$OUT"
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
URL=$(clean_url "$SUPABASE_DB_URL"); export PGPASSWORD=$SUPABASE_DB_PASSWORD
case $URL in *@db.*.supabase.co*) die "This is the direct connection, which GitHub cannot reach. Copy the 'Session pooler' string from Supabase > Connect.";; esac

mkdir "$WORK/b"
# one snapshot for all the rows, so accounts and their records always match
pg pg_dump "$URL" --data-only --no-owner -t 'public.*' -t auth.users -t auth.identities > "$WORK/b/data.sql"
pg pg_dump "$URL" --schema-only --no-owner -n public > "$WORK/b/live-schema.sql"   # for reference: what the database really had
cp "$HERE/../supabase/schema.sql" "$WORK/b/schema.sql"
date -u +%FT%TZ > "$WORK/b/made-at.txt"

for t in auth.users auth.identities public.profiles public.transactions public.settings; do
  grep -q "^COPY $t " "$WORK/b/data.sql" || die "The table $t is not in the copy."
done
grep -q "PostgreSQL database dump complete" "$WORK/b/data.sql" || die "The copy is incomplete."

NAME="spendwise-$(date -u +%F).tar.gz.gpg"
tar -C "$WORK/b" -czf "$WORK/plain.tgz" .
lock "$WORK/plain.tgz" "$OUT/$NAME"
# open it again the way a restore would, and compare
unlock "$OUT/$NAME" "$WORK/again.tgz"
cmp "$WORK/plain.tgz" "$WORK/again.tgz" || die "The encrypted file does not open correctly."
echo "Backup made and checked: $NAME ($(du -h "$OUT/$NAME" | cut -f1))"
