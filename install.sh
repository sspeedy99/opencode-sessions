#!/bin/bash
set -e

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

# Backfill historical sessions (INSERT OR IGNORE — safe to re-run)
sleep 1
"$SCRIPT_DIR/bin/oc-backfill"

echo ""
echo "Done. Make sure $BIN_DIR is in your PATH."
echo "Run 'oc-sessions' to view your session history."
