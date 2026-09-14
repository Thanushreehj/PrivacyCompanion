import React, { useCallback, useEffect, useState } from "react";
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { adaptiveEngine } from "../ai/adaptiveEngine";
import { getAllEvents } from "../db/database";
import { SUGGESTIONS, SUGGESTION_IDS } from "../ai/suggestions";
import BarRow from "../components/BarRow";
import { InteractionEvent, SuggestionId } from "../types";

export default function InsightsScreen() {
  const [events, setEvents] = useState<InteractionEvent[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    await adaptiveEngine.load();
    const [allEvents] = await Promise.all([getAllEvents()]);
    setEvents(allEvents);
    setCounts(adaptiveEngine.getCounts());
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Insights</Text>
      </SafeAreaView>
    );
  }

  const acceptRateBySuggestion: Record<SuggestionId, { rate: number; n: number }> = {} as any;
  for (const id of SUGGESTION_IDS) {
    const relevant = events.filter((e) => e.suggestionId === id);
    const rate = relevant.length
      ? relevant.reduce((s, e) => s + e.reward, 0) / relevant.length
      : 0;
    acceptRateBySuggestion[id] = { rate, n: relevant.length };
  }

  const overallAccept = events.length
    ? events.reduce((s, e) => s + e.reward, 0) / events.length
    : 0;

  const maxCount = Math.max(1, ...Object.values(counts));

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Text style={styles.title}>Insights</Text>
        <Text style={styles.subtitle}>
          Everything below comes from data that only ever lived on this device.
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Overall</Text>
          <Text style={styles.big}>{events.length}</Text>
          <Text style={styles.caption}>total interactions logged</Text>
          <Text style={[styles.big, { marginTop: 12 }]}>{(overallAccept * 100).toFixed(0)}%</Text>
          <Text style={styles.caption}>average acceptance rate</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>How often each suggestion is chosen</Text>
          {SUGGESTION_IDS.map((id) => (
            <BarRow
              key={id}
              label={SUGGESTIONS[id].title}
              value={(counts[id] ?? 0) / maxCount}
              displayValue={`${counts[id] ?? 0}`}
            />
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Acceptance rate per suggestion</Text>
          {SUGGESTION_IDS.map((id) => (
            <BarRow
              key={id}
              label={SUGGESTIONS[id].title}
              value={acceptRateBySuggestion[id].rate}
              displayValue={
                acceptRateBySuggestion[id].n
                  ? `${(acceptRateBySuggestion[id].rate * 100).toFixed(0)}%`
                  : "—"
              }
            />
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Model status</Text>
          <Text style={styles.caption}>
            Exploration rate: {(adaptiveEngine.getEpsilon() * 100).toFixed(1)}% — this decays
            automatically as the companion learns your patterns.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Raw interaction log (most recent 20)</Text>
          {events.length === 0 && <Text style={styles.caption}>Nothing logged yet.</Text>}
          {events.slice(0, 20).map((e) => (
            <View key={e.id} style={styles.logRow}>
              <Text style={styles.logTime}>
                {new Date(e.timestamp).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
              <Text style={styles.logSuggestion} numberOfLines={1}>
                {SUGGESTIONS[e.suggestionId].title}
              </Text>
              <Text
                style={[
                  styles.logReward,
                  e.reward === 1
                    ? styles.rewardAccepted
                    : e.reward === 0.4
                    ? styles.rewardSnoozed
                    : styles.rewardDismissed,
                ]}
              >
                {e.reward === 1 ? "Accepted" : e.reward === 0.4 ? "Snoozed" : "Dismissed"}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f7f7fb", padding: 20 },
  title: { fontSize: 24, fontWeight: "700", color: "#1a1a2e", marginTop: 12 },
  subtitle: { fontSize: 13, color: "#8888a0", marginTop: 4, marginBottom: 20 },
  section: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#1a1a2e", marginBottom: 10 },
  big: { fontSize: 32, fontWeight: "800", color: "#4f46e5" },
  caption: { fontSize: 12, color: "#888", marginTop: 2 },
  logRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#eee",
  },
  logTime: { width: 100, fontSize: 11, color: "#999" },
  logSuggestion: { flex: 1, fontSize: 13, color: "#333" },
  logReward: { fontSize: 11, fontWeight: "700", width: 70, textAlign: "right" },
  rewardAccepted: { color: "#16a34a" },
  rewardSnoozed: { color: "#d97706" },
  rewardDismissed: { color: "#999" },
});
