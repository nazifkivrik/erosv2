import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'

import * as schema from './schema/index'

export type DbType = BetterSQLite3Database<typeof schema>

export interface DatabaseResult {
  db: DbType
  sqlite: Database.Database
}

/**
 * Creates a configured SQLite database connection with WAL mode and foreign keys enabled.
 * @param dbPath - Path to the SQLite database file
 * @returns Object containing the Drizzle DB instance and raw SQLite connection
 */
export function createDatabase(dbPath: string): DatabaseResult {
  const sqlite = new Database(dbPath)

  // Enable WAL mode for better concurrency
  sqlite.exec('PRAGMA journal_mode = WAL')

  // Enable foreign key constraints
  sqlite.exec('PRAGMA foreign_keys = ON')

  const db = drizzle(sqlite, { schema })

  return { db, sqlite }
}
