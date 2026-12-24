#!/usr/bin/env bash
# Puts a backup into a NEW, EMPTY Supabase project. Refuses a project that already has accounts.
# Needs: RESTORE_DB_URL, RESTORE_DB_PASSWORD, BACKUP_PASSPHRASE. Usage: restore.sh <file.tar.gz.gpg>
set -euo pipefail
umask 077
HERE=$(cd "$(dirname "$0")" && pwd); . "$HERE/lib.sh"
need RESTORE_DB_URL; need RESTORE_DB_PASSWORD; need_passphrase
FILE=${1:?backup file}
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
URL=$(clean_url "$RESTORE_DB_URL"); export PGPASSWORD=$RESTORE_DB_PASSWORD

unlock "$FILE" "$WORK/plain.tgz" || die "Could not open the backup: wrong passphrase or damaged file."
mkdir "$WORK/b"; tar -C "$WORK/b" -xzf "$WORK/plain.tgz"
N=$(pg psql "$URL" -XAtq -v ON_ERROR_STOP=1 -c 'select count(*) from auth.users')
[ "$N" = 0 ] || die "This project already has $N accounts. Restore only into a new, empty project."

# All or nothing. "replica" turns the triggers off, so rows go back exactly as they were.
pg psql "$URL" -Xq -v ON_ERROR_STOP=1 --single-transaction -f /w/b/schema.sql -c 'set session_replication_role = replica' -f /w/b/data.sql > /dev/null
echo "Restored the backup made at $(cat "$WORK/b/made-at.txt"): $(pg psql "$URL" -XAtq -c 'select count(*) from auth.users') accounts, $(pg psql "$URL" -XAtq -c 'select count(*) from public.transactions') records."
