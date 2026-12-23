#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
echo "================================================="
echo " Starting CareConnect AI (Unified Frontend + API)"
echo "================================================="

if [ ! -f "$ROOT_DIR/frontend/dist/index.html" ]; then
  echo "[Frontend] Building React production bundle into frontend/dist..."
  cd "$ROOT_DIR/frontend"
  if [ ! -d "node_modules" ]; then
    npm install
  fi
  npm run build
  cd "$ROOT_DIR"
fi

if [ ! -d "$ROOT_DIR/backend/.venv" ]; then
  echo "[Backend] Creating Python venv and installing requirements..."
  python3 -m venv "$ROOT_DIR/backend/.venv"
  "$ROOT_DIR/backend/.venv/bin/pip" install -r "$ROOT_DIR/backend/requirements.txt"
fi

echo "[Backend] Initializing & seeding demo database..."
"$ROOT_DIR/backend/.venv/bin/python" "$ROOT_DIR/backend/seed.py"

echo ""
echo "Starting unified CareConnect AI server:"
echo "  App UI:     http://localhost:5000"
echo "  Health API: http://localhost:5000/api/health"
echo ""
cd "$ROOT_DIR/backend"
exec .venv/bin/python app.py
