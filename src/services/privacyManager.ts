import { Share } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAllEvents, clearAllEvents } from "../db/database";
import { adaptiveEngine } from "../ai/adaptiveEngine";
import { clearOpenLog, getOpenLog } from "./usageTracker";

/**
 * Builds a full local export of everything the companion knows about the
 * user: raw interaction history + the learned model weights. This is the
 * ONLY way data ever leaves the device, and only when the user explicitly
 * taps "Export" — it goes through the OS share sheet, not a server.
 */
export async function exportAllData(): Promise<void> {
  await adaptiveEngine.load();
  const events = await getAllEvents();
  const openLog = await getOpenLog();
  const payload = {
    exportedAt: new Date().toISOString(),
    interactionEvents: events,
    appOpenTimestamps: openLog,
    learnedWeights: adaptiveEngine.getWeightsSnapshot(),
    counts: adaptiveEngine.getCounts(),
    note: "This data has never left your device until you chose to export it.",
  };

  await Share.share({
    title: "Privacy Companion data export",
    message: JSON.stringify(payload, null, 2),
  });
}

/**
 * Wipes every trace of learned behavior and history: SQLite events table
 * and the AsyncStorage-persisted bandit weights. The companion starts
 * fresh, as if newly installed.
 */
export async function wipeAllData(): Promise<void> {
  await clearAllEvents();
  await adaptiveEngine.reset();
  await clearOpenLog();
  await AsyncStorage.multiRemove(["@companion/lastOpenTimestamp"]);
}
