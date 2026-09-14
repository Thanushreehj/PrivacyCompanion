import React, { useEffect, useState } from "react";
import {
  Alert,
  SafeAreaView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { exportAllData, wipeAllData } from "../services/privacyManager";
import { getLearningEnabled, setLearningEnabled } from "../services/settingsStore";

export default function SettingsScreen() {
  const [busy, setBusy] = useState(false);
  const [learningOn, setLearningOn] = useState(true);

  useEffect(() => {
    getLearningEnabled().then(setLearningOn);
  }, []);

  const toggleLearning = async (value: boolean) => {
    setLearningOn(value);
    await setLearningEnabled(value);
  };

  const handleExport = async () => {
    setBusy(true);
    try {
      await exportAllData();
    } catch (e) {
      Alert.alert("Export failed", "Something went wrong while preparing your data.");
    } finally {
      setBusy(false);
    }
  };

  const handleWipe = () => {
    Alert.alert(
      "Delete all data?",
      "This permanently erases every interaction and everything the companion has learned. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete everything",
          style: "destructive",
          onPress: async () => {
            setBusy(true);
            try {
              await wipeAllData();
              Alert.alert("Done", "All local data has been deleted.");
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Privacy & Settings</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>How this works</Text>
        <Text style={styles.body}>
          This companion learns from your taps using an on-device model that
          runs entirely on your phone. No interaction, suggestion, or piece of
          learned behavior is ever sent to a server — the app makes no network
          requests at all.
        </Text>
      </View>

      <View style={styles.section}>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1, marginRight: 12 }}>
            <Text style={styles.sectionTitle}>Adaptive learning</Text>
            <Text style={styles.body}>
              {learningOn
                ? "The companion is learning from your feedback."
                : "Learning is paused. Suggestions still use what's already learned, but nothing changes further until you turn this back on."}
            </Text>
          </View>
          <Switch value={learningOn} onValueChange={toggleLearning} />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your data</Text>
        <TouchableOpacity style={styles.actionBtn} onPress={handleExport} disabled={busy}>
          <Text style={styles.actionBtnText}>Export my data</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.dangerBtn]}
          onPress={handleWipe}
          disabled={busy}
        >
          <Text style={styles.actionBtnText}>Delete all data</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f7f7fb", padding: 20 },
  title: { fontSize: 24, fontWeight: "700", color: "#1a1a2e", marginTop: 12, marginBottom: 20 },
  section: { backgroundColor: "#fff", borderRadius: 16, padding: 18, marginBottom: 16 },
  toggleRow: { flexDirection: "row", alignItems: "center" },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#1a1a2e", marginBottom: 10 },
  body: { fontSize: 14, color: "#555", lineHeight: 21 },
  actionBtn: {
    backgroundColor: "#4f46e5",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },
  dangerBtn: { backgroundColor: "#e5484d" },
  actionBtnText: { color: "#fff", fontWeight: "600" },
});
