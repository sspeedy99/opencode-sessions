# opencode-session-tracking

Local session manager for [OpenCode](https://opencode.ai). Automatically logs every session — what you asked, which directory you were in, and when — to a local SQLite database. Browse your full history from the command line.

```
$ oc-sessions

active  date              directory                          title
------  ----------------  ---------------------------------  ------------------------------------------
*       2026-03-27T14:02  ~/code/api-gateway                 fix auth middleware race condition
*       2026-03-27T13:45  ~/code/billing-service             add stripe webhook handler
        2026-03-26T09:15  ~/code/infra                       terraform module for new region
        2026-03-25T16:40  ~/code/monorepo                    debug flaky CI pipeline
```

Sessions with activity in the last 30 minutes are marked `*`.

## How it works

An OpenCode [global plugin](https://opencode.ai/docs/plugins) captures every session automatically — no manual tagging or configuration needed.

```
OpenCode plugin (runs on every chat.message)
  ├── first message  →  POST title + directory + timestamp
  └── each message   →  POST session ID (updates last_active_at)
                              │
                              ▼
                     Docker container (Bun + SQLite)
                     localhost:4321, writes to mounted volume
                              │
                              ▼
                     ~/.local/share/oc-sessions/sessions.db
                              │
                              ▼
                     oc-sessions CLI (reads SQLite directly)
```

- The plugin fires on every `chat.message` event and POSTs to a local HTTP server running in Docker.
- The server writes to SQLite, mounted as a host volume so the CLI can read it directly without an HTTP call.
- On first install, all your existing OpenCode sessions are backfilled automatically.

## Quick start

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) with Compose
- `sqlite3` (pre-installed on macOS; `apt install sqlite3` on Linux)
- [OpenCode](https://opencode.ai)

### Install

```bash
git clone https://github.com/sspeedy99/opencode-sessions.git
cd opencode-sessions
./install.sh
```

This will:
1. Symlink the plugin into `~/.config/opencode/plugins/`
2. Symlink `oc-sessions` and `oc-backfill` into `~/.local/bin/`
3. Build and start the Docker container
4. Backfill all your existing OpenCode sessions

Make sure `~/.local/bin` is in your `PATH`:

```bash
# Add to ~/.zshrc or ~/.bashrc
export PATH="$HOME/.local/bin:$PATH"
```

Restart OpenCode to pick up the plugin. Every new session is tracked automatically from that point on.

## Usage

```bash
oc-sessions          # list all sessions, newest first
oc-backfill          # re-import from OpenCode's DB (idempotent, safe to re-run)
```

### Output columns

| Column | Description |
|--------|-------------|
| `active` | `*` if active in the last 30 minutes |
| `date` | When the session started (ISO 8601, minute precision) |
| `directory` | Working directory at session start |
| `title` | Your first message in the session (max 200 chars) |

### Configuration

| Environment variable | Default | Description |
|---------------------|---------|-------------|
| `OC_SESSIONS_DB` | `~/.local/share/oc-sessions/sessions.db` | Override the database path |

## Project structure

```
opencode-session-tracking/
├── server/
│   ├── index.ts              # Bun HTTP server + SQLite
│   └── Dockerfile
├── plugin/
│   └── session-tracker.ts    # OpenCode global plugin
├── bin/
│   ├── oc-sessions           # CLI — dumps session history
│   └── oc-backfill           # Import from OpenCode's own DB
├── docker-compose.yml        # localhost:4321, volume mount
├── install.sh                # One-command setup
└── AGENTS.md                 # Guidelines for AI agents
```

## How data is stored

SQLite database at `~/.local/share/oc-sessions/sessions.db`:

```sql
CREATE TABLE sessions (
  id             TEXT PRIMARY KEY,  -- OpenCode session ID
  title          TEXT NOT NULL,     -- First user message (max 200 chars)
  directory      TEXT NOT NULL,     -- Working directory
  created_at     TEXT NOT NULL,     -- ISO 8601 timestamp
  last_active_at TEXT NOT NULL      -- Updated on every message
);
```

Everything stays on your machine. No cloud, no telemetry, no network calls to external services.

## Uninstall

```bash
# Stop the container
docker compose down

# Remove symlinks
rm ~/.config/opencode/plugins/session-tracker.ts
rm ~/.local/bin/oc-sessions
rm ~/.local/bin/oc-backfill

# Remove the database (optional)
rm -rf ~/.local/share/oc-sessions
```

## License

MIT
