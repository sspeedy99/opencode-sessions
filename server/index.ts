import { Database } from "bun:sqlite";

const DB_PATH = process.env.DB_PATH ?? "/data/sessions.db";

const db = new Database(DB_PATH, { create: true, strict: true });
db.run("PRAGMA journal_mode = WAL");
db.run(`
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    directory TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_active_at TEXT NOT NULL
  )
`);
// Add last_active_at to existing DBs that predate this column
db.run(`ALTER TABLE sessions ADD COLUMN last_active_at TEXT`).changes; // no-op if exists

const insert = db.prepare(
  `INSERT INTO sessions (id, title, directory, created_at, last_active_at)
   VALUES ($id, $title, $directory, $created_at, $last_active_at)
   ON CONFLICT(id) DO UPDATE SET last_active_at = excluded.last_active_at`
);

const touch = db.prepare(
  "UPDATE sessions SET last_active_at = $last_active_at WHERE id = $id"
);

Bun.serve({
  port: 4321,
  routes: {
    "/sessions": {
      POST: async (req) => {
        const body = await req.json();
        const now = new Date().toISOString();
        if (body.title) {
          // First message: upsert full session record
          insert.run({
            id: body.id,
            title: body.title.slice(0, 200),
            directory: body.directory ?? "unknown",
            created_at: body.created_at ?? now,
            last_active_at: now,
          });
        } else {
          // Subsequent messages: just update last_active_at
          touch.run({ id: body.id, last_active_at: now });
        }
        return Response.json({ ok: true }, { status: 201 });
      },
      GET: () => {
        const rows = db
          .query(
            "SELECT id, title, directory, created_at FROM sessions ORDER BY created_at DESC"
          )
          .all();
        return Response.json(rows);
      },
    },
  },
  fetch() {
    return new Response("Not Found", { status: 404 });
  },
});

console.log(`session-tracker listening on :4321 (db: ${DB_PATH})`);
