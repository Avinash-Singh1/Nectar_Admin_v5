#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# deploy.sh  ·  Patient SSR Frontend (Angular 21 + SSR)
# Usage:  bash scripts/deploy.sh
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "▶  [nectar-ssr] Pulling latest code..."
cd "$ROOT"
git pull

echo "▶  [nectar-ssr] Installing dependencies..."
npm install --ignore-scripts

echo "▶  [nectar-ssr] Building SSR bundle (production)..."
# Runs: ng build (production config with SSR) && node scripts/postbuild-manifest.js
npm run build

echo "▶  [nectar-ssr] Ensuring logs directory exists..."
mkdir -p logs

echo "▶  [nectar-ssr] Reloading PM2 (zero-downtime)..."
npx pm2 reload ecosystem.config.js --env production --update-env

echo "▶  [nectar-ssr] Current PM2 status:"
npx pm2 status

echo "✅  nectar-ssr deployed successfully."
