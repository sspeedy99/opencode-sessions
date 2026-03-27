#!/bin/bash
set -e

command -v docker >/dev/null 2>&1 || { echo "Error: docker is required"; exit 1; }
command -v sqlite3 >/dev/null 2>&1 || { echo "Error: sqlite3 is required"; exit 1; }
docker compose version >/dev/null 2>&1 || { echo "Error: docker compose is required"; exit 1; }

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PLUGIN_DIR="$HOME/.config/opencode/plugins"
BIN_DIR="$HOME/.local/bin"
DATA_DIR="$HOME/.local/share/oc-sessions"

# Create directories
mkdir -p "$PLUGIN_DIR" "$BIN_DIR" "$DATA_DIR"

# Symlink plugin
ln -sf "$SCRIPT_DIR/plugin/session-tracker.ts" "$PLUGIN_DIR/session-tracker.ts"
echo "Linked plugin -> $PLUGIN_DIR/session-tracker.ts"

# Symlink CLI
ln -sf "$SCRIPT_DIR/bin/oc-sessions" "$BIN_DIR/oc-sessions"
echo "Linked CLI    -> $BIN_DIR/oc-sessions"

# Symlink backfill
ln -sf "$SCRIPT_DIR/bin/oc-backfill" "$BIN_DIR/oc-backfill"
echo "Linked backfill -> $BIN_DIR/oc-backfill"

# Start container
docker compose -f "$SCRIPT_DIR/docker-compose.yml" up -d --build
echo "Container started on :4321"

# Wait for container to create the DB, then backfill historical sessions
echo "Waiting for session-tracker to be ready..."
for i in $(seq 1 30); do
  [ -f "$DATA_DIR/sessions.db" ] && break
  sleep 1
done
if [ ! -f "$DATA_DIR/sessions.db" ]; then
  echo "Warning: session-tracker did not start in time. Run 'oc-backfill' manually."
else
  "$SCRIPT_DIR/bin/oc-backfill"
fi

echo ""
echo "Done. Make sure $BIN_DIR is in your PATH."
echo "Run 'oc-sessions' to view your session history."
