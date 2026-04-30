import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import type Database from 'better-sqlite3'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export function runMigrations(sqlite: Database.Database): void {
  const migrationsFolder = path.join(__dirname, '..', 'drizzle')
  const journalPath = path.join(migrationsFolder, 'meta', '_journal.json')
  const journal = JSON.parse(fs.readFileSync(journalPath, 'utf-8'))

  const migrationsTable = '__drizzle_migrations'
  sqlite.exec(`CREATE TABLE IF NOT EXISTS ${migrationsTable} (id INTEGER PRIMARY KEY AUTOINCREMENT, hash text NOT NULL, created_at INTEGER)`)

  const applied = new Set(
    sqlite.prepare(`SELECT hash FROM ${migrationsTable}`).all().map((r: any) => r.hash)
  )

  for (const entry of journal.entries as Array<{ tag: string }>) {
    const sqlPath = path.join(migrationsFolder, `${entry.tag}.sql`)
    if (!fs.existsSync(sqlPath)) continue
    if (applied.has(entry.tag)) continue

    const sql = fs.readFileSync(sqlPath, 'utf-8')
    sqlite.exec(sql)

    sqlite.prepare(`INSERT INTO ${migrationsTable} (hash, created_at) VALUES (?, ?)`).run(entry.tag, Date.now())
  }
}