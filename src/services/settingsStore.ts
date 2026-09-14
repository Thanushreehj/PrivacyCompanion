import AsyncStorage from "@react-native-async-storage/async-storage";

const LEARNING_ENABLED_KEY = "@companion/learningEnabled";

/**
 * Full user control over learned data, part 3 of 3:
 *  - view    -> Insights screen (aggregates) + raw log (Settings)
 *  - reset   -> privacyManager.wipeAllData()
 *  - disable -> this file. Turning learning off freezes the model exactly
 *               where it is: suggestions still use what's already been
 *               learned (so the app stays useful), but no further feedback
 *               changes the weights, and exploration stops.
 */
export async function getLearningEnabled(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(LEARNING_ENABLED_KEY);
  return raw === null ? true : raw === "true";
}

export async function setLearningEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(LEARNING_ENABLED_KEY, enabled ? "true" : "false");
}
