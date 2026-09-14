import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { adaptiveEngine } from "../ai/adaptiveEngine";
import { buildContext, SUGGESTIONS } from "../ai/suggestions";
import { getLastEventTimestamp, getRecentAcceptRate, initDb, logEvent } from "../db/database";
import { recordOpenAndGetFrequency } from "../services/usageTracker";
import { getLearningEnabled } from "../services/settingsStore";
import { ContextVector, Reward, SuggestionId } from "../types";
import type { RootStackParamList } from "../navigation";

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

const LAST_OPEN_KEY = "@companion/lastOpenTimestamp";

export default function HomeScreen({ navigation }: Props) {
  const [ready, setReady] = useState(false);
  const [current, setCurrent] = useState<{
    id: SuggestionId;
    context: ContextVector;
    explored: boolean;
  } | null>(null);
  const [feedbackGiven, setFeedbackGiven] = useState(false);
  const [epsilon, setEpsilon] = useState(0);
  const [totalInteractions, setTotalInteractions] = useState(0);
  const [learningEnabled, setLearningEnabledState] = useState(true);
  const [checkFrequency, setCheckFrequency] = useState(0);

  const boot = useCallback(async () => {
    await initDb();
    await adaptiveEngine.load();

    const lastOpenRaw = await AsyncStorage.getItem(LAST_OPEN_KEY);
    const lastOpen = lastOpenRaw ? parseInt(lastOpenRaw, 10) : null;
    const lastEventTs = await getLastEventTimestamp();
    const reference = lastOpen ?? lastEventTs ?? Date.now() - 60 * 60 * 1000;
    const minutesSinceLastOpen = (Date.now() - reference) / 60000;

    const recentAcceptRate = await getRecentAcceptRate();
    const freq = await recordOpenAndGetFrequency();
    const enabled = await getLearningEnabled();

    const context = buildContext({
      now: new Date(),
      recentAcceptRate,
      minutesSinceLastOpen,
      checkFrequency: freq,
    });

    const choice = adaptiveEngine.choose(context, { forceExploit: !enabled });
    setCurrent({ id: choice.id, context, explored: choice.explored });
    setEpsilon(adaptiveEngine.getEpsilon());
    setTotalInteractions(adaptiveEngine.getTotalInteractions());
    setLearningEnabledState(enabled);
    setCheckFrequency(freq);
    await AsyncStorage.setItem(LAST_OPEN_KEY, Date.now().toString());
    setReady(true);
  }, []);

  useEffect(() => {
    boot();
  }, [boot]);

  const respond = async (reward: Reward) => {
    if (!current) return;
    // Interaction history is always logged locally so Insights stays
    // accurate and transparent — but the model's weights only change if
    // adaptive learning is switched on in Settings.
    await logEvent(current.id, reward, current.context);
    if (learningEnabled) {
      await adaptiveEngine.update(current.id, current.context, reward);
      setEpsilon(adaptiveEngine.getEpsilon());
      setTotalInteractions(adaptiveEngine.getTotalInteractions());
    }
    setFeedbackGiven(true);
  };

  const nextSuggestion = async () => {
    setFeedbackGiven(false);
    setReady(false);
    await boot();
  };

  if (!ready || !current) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator />
      </SafeAreaView>
    );
  }

  const suggestion = SUGGESTIONS[current.id];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Your Companion</Text>
        <Text style={styles.subtitle}>
          {current.explored ? "Trying something new for you" : "Based on what it's learned"}
        </Text>
      </View>

      {!learningEnabled && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            Learning is paused — suggestions use what's already learned, but your feedback won't
            change it further.
          </Text>
        </View>
      )}
      {checkFrequency > 0.5 && (
        <View style={[styles.banner, styles.warnBanner]}>
          <Text style={styles.bannerText}>
            You've opened the app often in the last hour — maybe it's a good time for a real
            break.
          </Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{suggestion.title}</Text>
        <Text style={styles.cardBody}>{suggestion.body}</Text>
      </View>

      {!feedbackGiven ? (
        <View style={styles.actions}>
          <TouchableOpacity style={[styles.btn, styles.accept]} onPress={() => respond(1)}>
            <Text style={styles.btnText}>Do it</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btn, styles.snooze]} onPress={() => respond(0.4)}>
            <Text style={styles.btnText}>Later</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btn, styles.dismiss]} onPress={() => respond(0)}>
            <Text style={styles.btnText}>Not now</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={styles.nextBtn} onPress={nextSuggestion}>
          <Text style={styles.nextBtnText}>Get next suggestion</Text>
        </TouchableOpacity>
      )}

      <View style={styles.statsRow}>
        <Text style={styles.stat}>Interactions: {totalInteractions}</Text>
        <Text style={styles.stat}>Exploration: {(epsilon * 100).toFixed(0)}%</Text>
      </View>

      <View style={styles.navRow}>
        <TouchableOpacity onPress={() => navigation.navigate("Insights")}>
          <Text style={styles.link}>Insights →</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate("Settings")}>
          <Text style={styles.link}>Privacy & Settings →</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f7f7fb", padding: 20 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { marginTop: 12, marginBottom: 24 },
  title: { fontSize: 26, fontWeight: "700", color: "#1a1a2e" },
  subtitle: { fontSize: 13, color: "#8888a0", marginTop: 4 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardTitle: { fontSize: 20, fontWeight: "700", color: "#1a1a2e", marginBottom: 8 },
  cardBody: { fontSize: 15, color: "#555", lineHeight: 22 },
  banner: {
    backgroundColor: "#eef0ff",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  warnBanner: { backgroundColor: "#fff4e5" },
  bannerText: { fontSize: 12.5, color: "#444", lineHeight: 18 },
  actions: { flexDirection: "row", marginTop: 20, gap: 10 },
  btn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  accept: { backgroundColor: "#4f46e5" },
  snooze: { backgroundColor: "#d1d1e0" },
  dismiss: { backgroundColor: "#eee" },
  btnText: { color: "#fff", fontWeight: "600" },
  nextBtn: {
    marginTop: 20,
    backgroundColor: "#1a1a2e",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  nextBtnText: { color: "#fff", fontWeight: "600" },
  statsRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 28 },
  stat: { fontSize: 12, color: "#999" },
  navRow: { marginTop: "auto", paddingTop: 20 },
  link: { color: "#4f46e5", fontSize: 14, marginTop: 10, fontWeight: "600" },
});
