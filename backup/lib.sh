# Shared by backup.sh and restore.sh.
PG_IMAGE="${PG_IMAGE:-postgres:17-alpine}"
die() { echo "::error::$*"; exit 1; }

# The connection string is used without its password part ("[YOUR-PASSWORD]" or a real one);
# the password travels separately, so special characters in it need no encoding.
clean_url() { printf '%s' "$1" | tr -d '[:space:]' | sed -E 's#^(postgres(ql)?://[^:/@]+):.*@#\1@#'; }

need() { [ -n "${!1:-}" ] || die "The secret $1 is missing. Add it in Settings > Secrets and variables > Actions."; }
need_passphrase() { need BACKUP_PASSPHRASE; [ "${#BACKUP_PASSPHRASE}" -ge 20 ] || die "BACKUP_PASSPHRASE is too short: use at least 20 characters."; }

# pg <pg_dump|psql> args...   (PGPASSWORD is passed by name, so it never shows in the process list)
pg() { local tool=$1; shift; docker run --rm -i --network host -e PGPASSWORD -e PGSSLMODE -e PGCONNECT_TIMEOUT=20 -v "$WORK:/w" "$PG_IMAGE" "$tool" "$@"; }

lock()   { gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 --s2k-digest-algo SHA512 --s2k-count 65011712 -o "$2" "$1" 3<<<"$BACKUP_PASSPHRASE"; }
unlock() { gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt -o "$2" "$1" 3<<<"$BACKUP_PASSPHRASE"; }
