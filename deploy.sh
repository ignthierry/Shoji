#!/usr/bin/env bash
# ============================================================
# deploy.sh — build & restart Shoji RT 27 (PM2 + Next.js)
#
# Pakai:
#   cd /root/projects/shoji-rt27 && ./deploy.sh
#   ./deploy.sh --no-pull        # build ulang kode yang sudah ada
#   ./deploy.sh --branch main    # branch lain
#   ./deploy.sh --name shoji-rt27 --port 3030
#
# Sifat: idempoten. Aman diulang, aman saat build gagal
# (build lama dipulihkan otomatis, situs tidak mati).
# ============================================================
set -euo pipefail
export GIT_PAGER=cat
export GIT_TERMINAL_PROMPT=0

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

APP_NAME="shoji-rt27"
PORT="3030"
BRANCH="main"
DO_PULL=1

while [ $# -gt 0 ]; do
  case "$1" in
    --no-pull) DO_PULL=0 ;;
    --name)   APP_NAME="${2:?}"; shift ;;
    --port)   PORT="${2:?}"; shift ;;
    --branch) BRANCH="${2:?}"; shift ;;
    -h|--help) sed -n '2,20p' "$0"; exit 0 ;;
    *) echo "Opsi tidak dikenal: $1"; exit 1 ;;
  esac
  shift
done

CACHE_DIR="$APP_DIR/.deploy-cache"
mkdir -p "$CACHE_DIR"
LOCK_HASH="$CACHE_DIR/package-lock.md5"
SCHEMA_HASH="$CACHE_DIR/schema.md5"

log()  { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
ok()   { printf '\033[1;32m    %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m    %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31mGAGAL: %s\033[0m\n' "$*" >&2; exit 1; }

# ---------- 0. prasyarat ----------
log "Prasyarat"
[ -f "$APP_DIR/.env" ] || die ".env tidak ada di $APP_DIR (buat dulu dari .env.example)"
command -v node >/dev/null || die "node tidak ditemukan"
command -v npm  >/dev/null || die "npm tidak ditemukan"
command -v pm2  >/dev/null || die "pm2 tidak ditemukan"
node -v | sed 's/^/    node /'
npm  -v | sed 's/^/    npm  /'

# NEXT_PUBLIC_* di-inline saat build → wajib benar SEBELUM npm run build
APP_URL="$(sed -n 's/^NEXT_PUBLIC_APP_URL=["'\'']\{0,1\}\([^"'\'']*\)["'\'']\{0,1\}$/\1/p' .env | head -1)"
[ -n "$APP_URL" ] || die "NEXT_PUBLIC_APP_URL kosong di .env"
export NEXT_PUBLIC_APP_URL="$APP_URL"
ok "NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL"
grep -q '^DATABASE_URL=' .env || die "DATABASE_URL kosong di .env"

# ---------- 1. tarik kode ----------
if [ "$DO_PULL" = "1" ]; then
  log "Tarik kode (origin/$BRANCH)"
  git fetch --prune origin "$BRANCH"
  LOCAL="$(git rev-parse HEAD)"
  REMOTE="$(git rev-parse "origin/$BRANCH")"
  if [ "$LOCAL" = "$REMOTE" ]; then
    ok "Sudah di commit terbaru: $(git log --oneline -1)"
  else
    git diff --name-only HEAD "origin/$BRANCH" | head -20 | sed 's/^/    /'
    git merge --ff-only "origin/$BRANCH" >/dev/null
    ok "Sekarang: $(git log --oneline -1)"
  fi
else
  warn "Pull dilewati (--no-pull)"
fi

# ---------- 2. dependensi (hanya kalau lock berubah) ----------
log "Dependensi"
CUR_LOCK="$(md5sum package-lock.json | cut -d' ' -f1)"
OLD_LOCK="$(cat "$LOCK_HASH" 2>/dev/null || echo none)"
if [ "$CUR_LOCK" != "$OLD_LOCK" ] || [ ! -d node_modules ]; then
  npm ci --no-audit --no-fund
  echo "$CUR_LOCK" > "$LOCK_HASH"
  ok "npm ci selesai"
else
  ok "package-lock.json tidak berubah — lewati npm ci"
fi

# ---------- 3. prisma (schema berubah / client hilang) ----------
CUR_SCHEMA="$(md5sum prisma/schema.prisma | cut -d' ' -f1)"
OLD_SCHEMA="$(cat "$SCHEMA_HASH" 2>/dev/null || echo none)"
if [ "$CUR_SCHEMA" != "$OLD_SCHEMA" ] || [ ! -d node_modules/.prisma/client ]; then
  npx prisma generate
  echo "$CUR_SCHEMA" > "$SCHEMA_HASH"
  ok "prisma generate selesai"
else
  ok "schema.prisma tidak berubah — lewati prisma generate"
fi

# ---------- 4. build (dengan rollback .next) ----------
log "Build produksi"
rm -rf .next.prev
if [ -d .next ]; then mv .next .next.prev; fi
if ! npm run build; then
  warn "Build gagal — memulihkan build lama"
  rm -rf .next
  [ -d .next.prev ] && mv .next.prev .next
  die "build gagal, situs tetap memakai versi lama"
fi
rm -rf .next.prev
ok "Build ID: $(cat .next/BUILD_ID)"

# ---------- 5. jalankan / restart PM2 ----------
log "PM2: $APP_NAME"
if [ -f "$APP_DIR/ecosystem.config.cjs" ]; then
  pm2 startOrReload ecosystem.config.cjs --update-env >/dev/null
  ok "startOrReload ecosystem.config.cjs"
elif pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  pm2 restart "$APP_NAME" --update-env >/dev/null
  ok "restart"
else
  pm2 start node_modules/.bin/next --name "$APP_NAME" \
      --cwd "$APP_DIR" -i 1 --interpreter none \
      -- start -p "$PORT" -H 127.0.0.1 >/dev/null
  ok "start baru (port $PORT)"
fi
pm2 save >/dev/null

# ---------- 6. health check ----------
log "Health check http://127.0.0.1:$PORT"
CODE=000
for i in $(seq 1 20); do
  sleep 1
  CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://127.0.0.1:$PORT/login" || true)"
  [ "$CODE" = "200" ] && break
done
if [ "$CODE" = "200" ]; then
  ok "/login → 200"
else
  die "/login → $CODE (cek: pm2 logs $APP_NAME --lines 50)"
fi
curl -s -o /dev/null -w '    / → %{http_code}\n' --max-time 5 "http://127.0.0.1:$PORT/"

log "Selesai"
ok "$(git log --oneline -1)"
ok "Build $(cat .next/BUILD_ID) · PM2 $APP_NAME · port $PORT"
printf '\n    Uji publik: curl -sI %s/ | head -3\n\n' "$NEXT_PUBLIC_APP_URL"
