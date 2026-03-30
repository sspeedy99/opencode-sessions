# opencode-session-tracking

Tracks your [OpenCode](https://opencode.ai) sessions locally — what you worked on, where, and when.

```
active  date              directory                          title
------  ----------------  ---------------------------------  ------------------------------------------
*       2026-03-27T14:02  ~/code/api-gateway                fix auth middleware race condition
        2026-03-26T09:15  ~/code/billing-service            add stripe webhook handler
        2026-03-25T16:40  ~/code/infra                      terraform module for new region
```

`*` marks sessions active in the last 30 minutes.

## How it works

```
OpenCode plugin
  ├── first message  →  POST /sessions  →  Docker container (Bun + SQLite)
  └── each message   →  POST /sessions  →  updates last_active_at

oc-sessions CLI  →  reads SQLite directly via volume mount
```

- A global OpenCode plugin fires on every `chat.message` event and POSTs to a local HTTP server.
- The server runs in Docker and writes to a SQLite file mounted at `~/.local/share/oc-sessions/sessions.db`.
- The CLI reads that SQLite file directly — no HTTP roundtrip needed.

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) with Compose
- `sqlite3` CLI (`brew install sqlite3` on macOS)
- [OpenCode](https://opencode.ai)

## Installation

```bash
git clone https://github.com/youruser/opencode-session-tracking
cd opencode-session-tracking
./install.sh
```

`install.sh` does the following:
1. Symlinks the plugin into `~/.config/opencode/plugins/`
2. Symlinks `oc-sessions` and `oc-backfill` into `~/.local/bin/`
3. Builds and starts the Docker container
4. Imports all your existing OpenCode sessions (one-time backfill)

Make sure `~/.local/bin` is in your `PATH`:

```bash
# Add to ~/.zshrc or ~/.bashrc
export PATH="$HOME/.local/bin:$PATH"
```

## Usage

```bash
oc-sessions          # dump all sessions, newest first
```

Output columns:

| Column | Description |
|--------|-------------|
| `active` | `*` if session had activity in the last 30 minutes |
| `date` | Session start time (ISO 8601, minute precision) |
| `directory` | Working directory when the session started |
| `title` | First message you sent in the session (truncated to 200 chars) |

## Commands

| Command | Description |
|---------|-------------|
| `oc-sessions` | List all tracked sessions |
| `oc-backfill` | Re-import sessions from OpenCode's database (idempotent) |

## Configuration

| Environment variable | Default | Description |
|---------------------|---------|-------------|
| `OC_SESSIONS_DB` | `~/.local/share/oc-sessions/sessions.db` | Path to the SQLite database |

## Project structure

```
opencode-session-tracking/
├── server/
│   ├── index.ts          # Bun HTTP server + SQLite (~65 lines)
│   └── Dockerfile        # FROM oven/bun:1.3.6-alpine
├── plugin/
│   └── session-tracker.ts  # OpenCode global plugin (~43 lines)
├── bin/
│   ├── oc-sessions         # CLI — dumps session history
│   └── oc-backfill         # One-time import from OpenCode's DB
├── docker-compose.yml
└── install.sh
```

## Uninstall

```bash
# Stop and remove the container
docker compose down

# Remove symlinks
rm ~/.config/opencode/plugins/session-tracker.ts
rm ~/.local/bin/oc-sessions
rm ~/.local/bin/oc-backfill

# Optionally remove the database
rm -rf ~/.local/share/oc-sessions
```
