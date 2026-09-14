import * as SQLite from "expo-sqlite";
import { ContextVector, InteractionEvent, Reward, SuggestionId } from "../types";

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync("companion.db");
  }
  return dbPromise;
}

export async function initDb(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp INTEGER NOT NULL,
      suggestionId TEXT NOT NULL,
      reward REAL NOT NULL,
      context TEXT NOT NULL
    );
  `);
}

export async function logEvent(
  suggestionId: SuggestionId,
  reward: Reward,
  context: ContextVector
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    "INSERT INTO events (timestamp, suggestionId, reward, context) VALUES (?, ?, ?, ?);",
    [Date.now(), suggestionId, reward, JSON.stringify(context)]
  );
}

export async function getAllEvents(): Promise<InteractionEvent[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number;
    timestamp: number;
    suggestionId: string;
    reward: number;
    context: string;
  }>("SELECT * FROM events ORDER BY timestamp DESC;");

  return rows.map((r) => ({
    id: r.id,
    timestamp: r.timestamp,
    suggestionId: r.suggestionId as SuggestionId,
    reward: r.reward as Reward,
    context: JSON.parse(r.context),
  }));
}

export async function getLastEventTimestamp(): Promise<number | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ timestamp: number }>(
    "SELECT timestamp FROM events ORDER BY timestamp DESC LIMIT 1;"
  );
  return row?.timestamp ?? null;
}

export async function getRecentAcceptRate(sampleSize = 15): Promise<number> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ reward: number }>(
    "SELECT reward FROM events ORDER BY timestamp DESC LIMIT ?;",
    [sampleSize]
  );
  if (rows.length === 0) return 0.5; // neutral prior
  const avg = rows.reduce((s, r) => s + r.reward, 0) / rows.length;
  return avg;
}

export async function clearAllEvents(): Promise<void> {
  const db = await getDb();
  await db.execAsync("DELETE FROM events;");
}
