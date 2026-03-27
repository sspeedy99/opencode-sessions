import { Database } from "bun:sqlite";

const DB_PATH = process.env.DB_PATH ?? "/data/sessions.db";

const db = new Database(DB_PATH, { create: true, strict: true });
db.run("PRAGMA journal_mode = WAL");
db.run(`
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    directory TEXT NOT NULL,
    created_at TEXT NOT NULL
  )
`);

const insert = db.prepare(
  "INSERT OR IGNORE INTO sessions (id, title, directory, created_at) VALUES ($id, $title, $directory, $created_at)"
);

Bun.serve({
  port: 4321,
  routes: {
    "/sessions": {
      POST: async (req) => {
        const body = await req.json();
        insert.run({
          id: body.id,
          title: body.title?.slice(0, 200) ?? "untitled",
          directory: body.directory ?? "unknown",
          created_at: body.created_at ?? new Date().toISOString(),
        });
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
