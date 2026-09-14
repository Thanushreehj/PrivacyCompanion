import AsyncStorage from "@react-native-async-storage/async-storage";

const OPEN_LOG_KEY = "@companion/openLog";
const MAX_LOG_SIZE = 50;
const ONE_HOUR_MS = 60 * 60 * 1000;

/**
 * Compulsive-checking detector: keeps a short rolling local log of app-open
 * timestamps (capped at MAX_LOG_SIZE, oldest entries drop off) and reports
 * how many opens happened in the last hour, normalized 0-1. This is what
 * lets the companion tell the difference between "opened once, calmly" and
 * "opened six times in twenty minutes" — the latter is exactly the pattern
 * healthy-digital-habits nudges should target.
 */
export async function recordOpenAndGetFrequency(): Promise<number> {
  const raw = await AsyncStorage.getItem(OPEN_LOG_KEY);
  const log: number[] = raw ? JSON.parse(raw) : [];
  const now = Date.now();

  log.push(now);
  const trimmed = log.slice(-MAX_LOG_SIZE);
  await AsyncStorage.setItem(OPEN_LOG_KEY, JSON.stringify(trimmed));

  const opensInLastHour = trimmed.filter((t) => now - t <= ONE_HOUR_MS).length;
  const CHECK_CAP = 6; // 6+ opens/hour treated as maximally compulsive
  return Math.min(opensInLastHour / CHECK_CAP, 1);
}

export async function getOpenLog(): Promise<number[]> {
  const raw = await AsyncStorage.getItem(OPEN_LOG_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function clearOpenLog(): Promise<void> {
  await AsyncStorage.removeItem(OPEN_LOG_KEY);
}
