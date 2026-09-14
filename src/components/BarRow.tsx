import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface Props {
  label: string;
  value: number; // 0-1
  displayValue: string;
}

export default function BarRow({ label, value, displayValue }: Props) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={styles.row}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
      <Text style={styles.value}>{displayValue}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", marginVertical: 6 },
  label: { width: 110, fontSize: 13, color: "#333" },
  track: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#e5e5ea",
    overflow: "hidden",
    marginHorizontal: 8,
  },
  fill: { height: "100%", backgroundColor: "#4f46e5", borderRadius: 5 },
  value: { width: 40, fontSize: 12, color: "#666", textAlign: "right" },
});
