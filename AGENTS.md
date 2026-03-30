# AGENTS.md

Guidelines for AI agents working in this repository.

## What this repo does

Tracks OpenCode sessions locally. Three moving parts:

1. **`plugin/session-tracker.ts`** — OpenCode global plugin. Fires on `chat.message`, POSTs session data to the local server.
2. **`server/index.ts`** — Bun HTTP server. Receives POSTs, writes to SQLite at `/data/sessions.db`.
3. **`bin/oc-sessions`** — Shell CLI. Reads the SQLite file directly and dumps to stdout.

## Key constraints

- **No cloud, no external services.** Everything runs locally. Do not add network calls to external endpoints.
- **Minimal surface area.** This tool does one thing. Do not add features unless explicitly asked.
- **YAGNI.** If something isn't called anywhere, remove it.
- **Plugin must be silent on failure.** If the server is down, the plugin must not crash or block OpenCode. All fetch calls must have a timeout and swallow errors.

## File locations (runtime)

| Path | What |
|------|------|
| `~/.local/share/oc-sessions/sessions.db` | SQLite database (host-side volume mount) |
| `~/.config/opencode/plugins/session-tracker.ts` | Symlink to plugin |
| `~/.local/bin/oc-sessions` | Symlink to CLI |
| `~/.local/bin/oc-backfill` | Symlink to backfill script |

## SQLite schema

```sql
CREATE TABLE sessions (
  id            TEXT PRIMARY KEY,   -- OpenCode session ID (ses_...)
  title         TEXT NOT NULL,      -- First user message, max 200 chars
  directory     TEXT NOT NULL,      -- Working directory at session start
  created_at    TEXT NOT NULL,      -- ISO 8601 (e.g. 2026-03-27T10:16:05.270Z)
  last_active_at TEXT NOT NULL      -- Updated on every chat.message event
);
```

Timestamps are ISO 8601 strings (`YYYY-MM-DDTHH:MM:SSZ`). The backfill uses `strftime('%Y-%m-%dT%H:%M:%SZ', ...)` to match the server's `new Date().toISOString()` format.

## Server

- Runs inside Docker, listens on port `4321`.
- Bound to `127.0.0.1` on the host (via `docker-compose.yml`) — not exposed on the network.
- `DB_PATH` env var overrides the default `/data/sessions.db` (used for local testing).
- Two prepared statements: `insert` (first message, full upsert) and `touch` (subsequent messages, updates `last_active_at` only). Both are upserts — neither will silently drop data.
- The `ALTER TABLE ... ADD COLUMN` migration is wrapped in `try/catch` because it throws on fresh DBs where `CREATE TABLE` already includes the column.

## Plugin

- Uses the `chat.message` hook (not the generic `event` hook).
- `output.parts` contains the **user's** message parts. The first `text` part is the session title.
- Tracks registered sessions in a `Set<string>` to distinguish first vs. subsequent messages.
- All fetch calls use a 2-second `AbortController` timeout.
- On server error (`!res.ok`) or network failure, the session is removed from `registered` so the next message retries the full insert.

## Backfill

- Reads from `~/.local/share/opencode/opencode.db` (OpenCode's own database).
- Uses SQLite `ATTACH` to cross-query both databases in one call.
- `INSERT OR IGNORE` — safe to run multiple times.
- Filters `WHERE parent_id IS NULL` to skip sub-sessions.
- Called automatically by `install.sh` on first install.

## Testing changes

```bash
# Start the container
docker compose up -d --build

# Test a POST (first message)
curl -s -X POST http://localhost:4321/sessions \
  -H "Content-Type: application/json" \
  -d '{"id":"test-123","title":"test session","directory":"/tmp","created_at":"2026-01-01T00:00:00Z"}'

# Test a touch (subsequent message)
curl -s -X POST http://localhost:4321/sessions \
  -H "Content-Type: application/json" \
  -d '{"id":"test-123"}'

# View output
oc-sessions

# Clean up test data
sqlite3 ~/.local/share/oc-sessions/sessions.db "DELETE FROM sessions WHERE id='test-123';"
```

## Common mistakes to avoid

- Do not add a `GET /sessions` endpoint — the CLI reads SQLite directly and does not use HTTP.
- Do not bind the server to `0.0.0.0` inside Docker — keep `127.0.0.1:4321:4321` in `docker-compose.yml` so it's not exposed on the network. The server itself binds to all interfaces inside the container (required for Docker port forwarding to work).
- Do not commit `node_modules/` — it is gitignored.
- Do not use `sleep` in `install.sh` to wait for the container — poll for `sessions.db` instead.
