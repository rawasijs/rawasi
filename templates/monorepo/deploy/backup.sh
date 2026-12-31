#!/bin/sh
# The backups of the production stack: the database and the uploaded files, every night, kept on
# this server and, once BACKUP_S3_BUCKET is set, on another one, encrypted. It runs in the `backup`
# service of compose.yml; on the server, in the project's folder:
#   pnpm prod:backup            # one now
#   pnpm prod:backups           # what there is
#   pnpm prod:restore <name>    # back to one of them
#
# /backups/<date_time>/            one backup, whole: a name without .partial was finished
#   database.gz | database.dump    the database
#   files/                         the uploaded files; one that did not change takes no more space
#   made                           when, in seconds
# /storage                         the app's uploaded files
# /status/backup.json              how the backups are doing, for the API
set -eu

HOUR=${BACKUP_HOUR:-3}
KEEP_DAYS=${BACKUP_KEEP_DAYS:-7}
KEEP_WEEKS=${BACKUP_KEEP_WEEKS:-4}
KEEP_OFFSITE_DAYS=35
KEEP_OFFSITE_LEAST=7
DB=app
TRIAL=app_trial
# Asia/Riyadh, which never moves its clocks: these images have no time zone files.
export TZ='<+03>-3'
OFFSET=10800

say() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }
fail() {
  say "✖ $*" >&2
  exit 1
}

# rawasi:engine postgresql
# --- The database: PostgreSQL ---
export PGHOST=postgres PGUSER=app PGPASSWORD="$DATABASE_PASSWORD"
DUMP=database.dump
sql() { psql -d postgres -v ON_ERROR_STOP=1 -qAtc "$1"; }
db_ready() { pg_isready -q -d "$DB"; }
db_dump() { pg_dump -Fc -f "$1" "$DB"; }
db_drop() { sql "DROP DATABASE IF EXISTS $1 WITH (FORCE)" 2>/dev/null; }
# A backup into a database of its own, made anew.
db_load() {
  db_drop "$2" && sql "CREATE DATABASE $2 TEMPLATE template0" &&
    pg_restore --exit-on-error --no-owner -d "$2" "$1"
}
db_tables() {
  psql -d "$1" -qAtc "SELECT count(*) FROM information_schema.tables WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('pg_catalog', 'information_schema')"
}
# The database the app reads, replaced by the one the backup was just loaded into.
db_replace() {
  db_drop "${DB}_before"
  sql "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$DB'" >/dev/null
  sql "ALTER DATABASE $DB RENAME TO ${DB}_before"
  sql "ALTER DATABASE $TRIAL RENAME TO $DB"
  db_drop "${DB}_before"
}
# rawasi:engine-end postgresql
# rawasi:engine mysql
# # --- The database: MySQL ---
# export MYSQL_PWD="$DATABASE_PASSWORD"
# DB_HOST=mysql
# CLIENT=mysql
# DUMPER='mysqldump --set-gtid-purged=OFF'
# rawasi:engine-end mysql
# rawasi:engine mariadb
# # --- The database: MariaDB ---
# export MYSQL_PWD="$DATABASE_PASSWORD"
# DB_HOST=mariadb
# CLIENT=mariadb
# DUMPER=mariadb-dump
# rawasi:engine-end mariadb
# rawasi:engine mysql|mariadb
# DUMP=database.gz
# sql() { $CLIENT -h "$DB_HOST" -u root -N -B -e "$1"; }
# db_ready() { sql 'SELECT 1' >/dev/null 2>&1; }
# db_dump() {
#   $DUMPER -h "$DB_HOST" -u root --single-transaction --quick --routines --triggers --hex-blob \
#     --default-character-set=utf8mb4 "$DB" >"$1.sql" &&
#     tail -n 1 "$1.sql" | grep -q '^-- Dump completed' && gzip "$1.sql" && mv "$1.sql.gz" "$1"
# }
# db_drop() { sql "DROP DATABASE IF EXISTS $1"; }
# # A backup into a database of its own, made anew, its texts compared as the app's are.
# db_load() {
#   made=$(sql "SELECT CONCAT('CHARACTER SET ', default_character_set_name, ' COLLATE ', default_collation_name) FROM information_schema.schemata WHERE schema_name = '$DB'")
#   gzip -t "$1" && db_drop "$2" && sql "CREATE DATABASE $2 ${made:-CHARACTER SET utf8mb4}" &&
#     gzip -dc "$1" | $CLIENT -h "$DB_HOST" -u root --default-character-set=utf8mb4 "$2"
# }
# db_tables() {
#   sql "SELECT count(*) FROM information_schema.tables WHERE table_type = 'BASE TABLE' AND table_schema = '$1'"
# }
# # The database the app reads, made again from the backup, which was just loaded once whole.
# db_replace() {
#   db_load "/backups/$1/$DUMP" "$DB"
#   db_drop "$TRIAL"
# }
# rawasi:engine-end mysql|mariadb

# --- What is kept ---

# The finished backups, newest first.
names() {
  find /backups -mindepth 1 -maxdepth 1 -type d -name '20*' ! -name '*.partial' |
    sed 's|.*/||' | sort -r
}
newest() { names | head -n 1; }
# Removes one backup, or what was left of one: nothing but a name that is a backup's.
discard() {
  case "$1" in
    20??-??-??_?????? | 20??-??-??_??????.partial) rm -rf "/backups/$1" ;;
    *) fail "\"$1\" is not a backup" ;;
  esac
}
note() { head -n 1 "/backups/$1" 2>/dev/null || :; }
made_at() { at=$(note "$1/made") && echo "${at:-0}"; }
iso() {
  if [ "${1:-0}" -gt 0 ]; then TZ=UTC0 date -d "@$1" '+"%Y-%m-%dT%H:%M:%SZ"'; else echo null; fi
}

# How the backups are doing, for the API: it tells the administrators when they stop.
write_status() {
  last=$(newest)
  size=0
  [ -z "$last" ] || size=$(du -sk "/backups/$last" | awk '{ print $1 * 1024 }')
  error=$(note .error)
  cat >/status/backup.json.new <<EOF
{
  "checkedAt": $(iso "$(date +%s)"),
  "lastAt": $(iso "$([ -z "$last" ] || made_at "$last")"),
  "bytes": $size,
  "count": $(names | wc -l | tr -d ' '),
  "restoreTriedAt": $(iso "$(note .restore-tried)"),
  "offsite": $(if offsite_on; then echo true; else echo false; fi),
  "offsiteAt": $(iso "$(note .offsite-at)"),
  "error": $(if [ -n "$error" ]; then echo "\"$error\""; else echo null; fi)
}
EOF
  chmod 644 /status/backup.json.new
  mv /status/backup.json.new /status/backup.json
}
# What went wrong, one of: database, files, restore, offsite (or nothing any more).
problem() {
  if [ -n "$1" ]; then echo "$1" >/backups/.error; else rm -f /backups/.error; fi
  write_status
}

# The newest of each of the last days, then the newest of each of the weeks before them.
tidy() {
  today=$(date +%Y-%m-%d)
  days='' weeks='' day_count=0 week_count=0
  for kept in $(names); do
    day=${kept%%_*}
    week=$(date -d "$day" +%G-%V)
    case " $days " in *" $day "*)
      # Another of the same day: only today's are all kept.
      [ "$day" = "$today" ] || discard "$kept"
      continue
      ;;
    esac
    if [ "$day_count" -lt "$KEEP_DAYS" ]; then
      days="$days $day"
      day_count=$((day_count + 1))
      continue
    fi
    case " $weeks " in *" $week "*) ;; *)
      if [ "$week_count" -lt "$KEEP_WEEKS" ]; then
        weeks="$weeks $week"
        week_count=$((week_count + 1))
        continue
      fi
      ;;
    esac
    discard "$kept"
  done
}

# --- The copy off this server: any S3, everything encrypted with BACKUP_PASSWORD first ---

offsite_on() { [ -n "${BACKUP_S3_BUCKET:-}" ]; }
offsite_setup() {
  offsite_on || fail 'BACKUP_S3_BUCKET is not set in deploy/.env: there is no copy off this server'
  [ -n "${BACKUP_PASSWORD:-}" ] ||
    fail 'BACKUP_PASSWORD is empty in deploy/.env: the copy off this server is encrypted with it'
  export RCLONE_CONFIG_BUCKET_TYPE=s3 RCLONE_CONFIG_BUCKET_PROVIDER="${BACKUP_S3_PROVIDER:-Other}"
  export RCLONE_CONFIG_BUCKET_ENDPOINT="${BACKUP_S3_ENDPOINT:-}"
  export RCLONE_CONFIG_BUCKET_REGION="${BACKUP_S3_REGION:-}"
  export RCLONE_CONFIG_BUCKET_ACCESS_KEY_ID="${BACKUP_S3_ACCESS_KEY_ID:-}"
  export RCLONE_CONFIG_BUCKET_SECRET_ACCESS_KEY="${BACKUP_S3_SECRET_ACCESS_KEY:-}"
  export RCLONE_CONFIG_BUCKET_NO_CHECK_BUCKET=true
  export RCLONE_CONFIG_OFFSITE_TYPE=crypt
  export RCLONE_CONFIG_OFFSITE_REMOTE="bucket:$BACKUP_S3_BUCKET/${PROJECT_NAME:-app}"
  RCLONE_CONFIG_OFFSITE_PASSWORD=$(printf %s "$BACKUP_PASSWORD" | rclone obscure -)
  export RCLONE_CONFIG_OFFSITE_PASSWORD
  # Asked first: a wrong key or bucket is said as the other server says it.
  copy lsf --max-depth 1 "bucket:$BACKUP_S3_BUCKET" >/dev/null ||
    fail "the bucket $BACKUP_S3_BUCKET does not answer: see BACKUP_S3_* in deploy/.env"
}
copy() { rclone --config /dev/null --log-level ERROR "$@"; }
digits() { echo "$1" | tr -d _-; }
offsite_dirs() { copy lsf --dirs-only "offsite:$1" 2>/dev/null | tr -d / | sort -r; }

# database/<name>/ holds each database; files/ the files as they are now; files-before/<name>/ what
# that backup found changed or deleted, as it was before.
offsite_send() {
  name=$1
  copy copy "/backups/$name/$DUMP" "offsite:database/$name" || return 1
  copy sync "/backups/$name/files" offsite:files --backup-dir "offsite:files-before/$name" ||
    return 1
  # The old ones go, but never the last few there are: after a long stop, or on a new server, those
  # are what is worth having.
  since=$(date -d "@$(($(date +%s) - KEEP_OFFSITE_DAYS * 86400))" +%Y%m%d)
  oldest='' there=0
  for old in $(offsite_dirs database); do
    there=$((there + 1))
    if [ "$there" -le "$KEEP_OFFSITE_LEAST" ] || [ "$(digits "${old%%_*}")" -ge "$since" ]; then
      oldest=$old
    else
      copy purge "offsite:database/$old" || :
    fi
  done
  for old in $(offsite_dirs files-before); do
    [ "$(digits "$old")" -gt "$(digits "$oldest")" ] || copy purge "offsite:files-before/$old" || :
  done
  echo "$name" >/backups/.offsite
  date +%s >/backups/.offsite-at
}
offsite_sent() { [ "$(note .offsite)" = "$(newest)" ]; }
offsite_update() {
  offsite_on || return 0
  # In a shell of its own: what is missing from the settings stops the copy, not the backups.
  if (offsite_setup && offsite_send "$(newest)"); then
    say '✓ copied off this server, encrypted'
    problem ''
  else
    problem offsite
    return 1
  fi
}

# --- One backup ---

# One at a time: a second one does not wait, it says so.
lock() {
  other=$(note .lock)
  if [ -n "$other" ] && [ "$other" != $$ ] && kill -0 "$other" 2>/dev/null; then
    fail 'a backup or a restore is running: try again when it is done'
  fi
  echo $$ >/backups/.lock
  trap 'rm -f /backups/.lock' EXIT
}

take() {
  for left in $(find /backups -mindepth 1 -maxdepth 1 -name '20*.partial' | sed 's|.*/||'); do
    discard "$left"
  done
  new=$(date +%Y-%m-%d_%H%M%S)
  part="/backups/$new.partial"
  mkdir "$part"
  say "taking $new"
  if ! db_dump "$part/$DUMP" || [ ! -s "$part/$DUMP" ]; then
    discard "$new.partial"
    problem database
    return 1
  fi
  # The last backup's files, linked and not copied: only what changed since is written.
  last=$(newest)
  if [ -n "$last" ]; then cp -al "/backups/$last/files" "$part/files"; else mkdir "$part/files"; fi
  if ! copy sync --metadata /storage "$part/files"; then
    discard "$new.partial"
    problem files
    return 1
  fi
  # A backup nobody restored is a hope: once a week it is loaded into a database of its own.
  tried=$(note .restore-tried)
  if [ $(($(date +%s) - ${tried:-0})) -gt 600000 ]; then
    if db_load "$part/$DUMP" "$TRIAL" && [ "$(db_tables "$TRIAL")" = "$(db_tables "$DB")" ]; then
      db_drop "$TRIAL"
      date +%s >/backups/.restore-tried
      say '✓ restored it into a database of its own: it works'
    else
      db_drop "$TRIAL" || :
      discard "$new.partial"
      problem restore
      return 1
    fi
  fi
  date +%s >"$part/made"
  mv "$part" "/backups/$new"
  tidy
  problem ''
  say "✓ $new ($(du -sh "/backups/$new" | awk '{ print $1 }'))"
}

wait_for_db() {
  tries=0
  until db_ready; do
    tries=$((tries + 1))
    [ "$tries" -lt 60 ] || return 1
    sleep 2
  done
}

# --- The commands ---

# Whether the last backup is older than the last time one should have been taken: a server that
# was off at that hour takes it when it is back.
due() {
  now=$(date +%s)
  slot=$(((now + OFFSET) / 86400 * 86400 - OFFSET + HOUR * 3600))
  [ "$slot" -le "$now" ] || slot=$((slot - 86400))
  last=$(newest)
  [ -z "$last" ] || [ "$(made_at "$last")" -lt "$slot" ]
}

loop() {
  trap 'exit 0' TERM INT
  say "a backup every day at $HOUR:00 (Riyadh); the last $KEEP_DAYS days and $KEEP_WEEKS weeks kept"
  offsite_on || say 'only on this server: set BACKUP_S3_* in deploy/.env for a copy elsewhere'
  while :; do
    pause=300
    # Another process each time, so its lock goes with it. After a failure, an hour later.
    if due; then
      backup now || pause=3600
    elif offsite_on && ! offsite_sent; then
      backup send || pause=3600
    else
      write_status
    fi
    sleep "$pause" &
    wait $!
  done
}

list() {
  [ -n "$(newest)" ] || say 'no backup yet'
  for name in $(names); do
    echo "$name  $(du -shc "/backups/$name/$DUMP" "/backups/$name/files" | awk 'END { print $1 }')"
  done
  offsite_on || return 0
  offsite_setup
  echo 'off this server (pnpm prod:restore <name> brings one back):'
  for name in $(offsite_dirs database); do echo "$name"; done
}

# A backup only the other server has, brought here: the files as they are now, then what changed
# since it was taken, from the last change to the first.
fetch() {
  offsite_setup
  name=$1
  part="/backups/$name.partial"
  offsite_dirs database | grep -qx "$name" || fail "$name is not off this server either"
  say "bringing $name"
  discard "$name.partial"
  mkdir -p "$part/files"
  copy copy "offsite:database/$name" "$part"
  copy copy offsite:files "$part/files"
  for later in $(offsite_dirs files-before); do
    [ "$(digits "$later")" -gt "$(digits "$name")" ] || continue
    copy copy --ignore-times "offsite:files-before/$later" "$part/files"
  done
  date -d "${name%%_*} $(echo "${name#*_}" | sed 's/\(..\)\(..\)\(..\)/\1:\2:\3/')" +%s >"$part/made"
  mv "$part" "/backups/$name"
}

known() {
  case "$1" in 20??-??-??_??????) ;; *) fail "\"$1\" is not a backup: pnpm prod:backups" ;; esac
}

restore() {
  name=$1
  # Loaded whole on the side first: what the app reads is replaced only by one that works.
  say "loading $name"
  db_load "/backups/$name/$DUMP" "$TRIAL" || {
    db_drop "$TRIAL" || :
    fail "$name does not load: nothing was changed"
  }
  # The folder's owner is the API's user, who writes there.
  owner=$(stat -c %u:%g /storage)
  db_replace "$name"
  copy sync --metadata "/backups/$name/files" /storage
  chown -R "$owner" /storage
  say "✓ the database and the files are those of $name"
}

case "${1:-loop}" in
  loop) loop ;;
  now)
    lock
    wait_for_db || {
      problem database
      fail 'the database does not answer'
    }
    take
    offsite_update || say '✖ kept on this server, but not copied off it (see above)'
    ;;
  send)
    lock
    offsite_update
    ;;
  list) list ;;
  fetch)
    lock
    known "${2:-}"
    [ -d "/backups/$2" ] || fetch "$2"
    ;;
  restore)
    lock
    known "${2:-}"
    [ -d "/backups/$2" ] || fail "$2 is not here: backup fetch $2"
    wait_for_db || fail 'the database does not answer'
    restore "$2"
    ;;
  *) fail "backup loop | now | list | fetch <name> | restore <name>, not \"$1\"" ;;
esac
