import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { monthCells, shiftMonth } from "../lib/desk-rules";
import { dayKey, fullDate } from "../lib/format";
import { color, HIT, radius } from "../lib/theme";
import { Row, T } from "./ui";

/** One month of tappable days. `value` and `max` are YYYY-MM-DD. */
export function DayPicker({ value, onChange, max }: { value: string; onChange: (key: string) => void; max?: string }) {
  const [month, setMonth] = useState(value);
  const today = dayKey();
  const cells = monthCells(month);
  const title = new Date(`${month}T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  const step = (n: number, label: string, icon: "chevron-back" | "chevron-forward") => {
    const off = !!max && n > 0 && shiftMonth(month, n) > max;
    return (
      <Pressable
        onPress={() => setMonth(shiftMonth(month, n))}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: off }}
        style={({ pressed }) => ({ width: HIT, height: HIT, alignItems: "center", justifyContent: "center", opacity: off ? 0.3 : pressed ? 0.6 : 1 })}
      >
        <Ionicons name={icon} size={20} color={color.text} />
      </Pressable>
    );
  };

  return (
    <View>
      <Row style={{ justifyContent: "space-between" }}>
        {step(-1, "Previous month", "chevron-back")}
        <T variant="smallStrong">{title}</T>
        {step(1, "Next month", "chevron-forward")}
      </Row>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <View key={d} style={{ width: `${100 / 7}%`, alignItems: "center" }}>
            <T variant="caption" tone="faint">
              {d}
            </T>
          </View>
        ))}
        {cells.map((key, i) => {
          if (!key) return <View key={`gap-${i}`} style={{ width: `${100 / 7}%` }} />;
          const on = key === value;
          const off = !!max && key > max;
          return (
            <Pressable
              key={key}
              onPress={() => onChange(key)}
              disabled={off}
              accessibilityRole="button"
              accessibilityLabel={key === today ? `${fullDate(key)}, today` : fullDate(key)}
              accessibilityState={{ selected: on, disabled: off }}
              style={({ pressed }) => ({
                width: `${100 / 7}%`,
                height: HIT,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: radius.sm,
                backgroundColor: on ? color.accent : "transparent",
                borderWidth: key === today && !on ? 1 : 0,
                borderColor: color.lineStrong,
                opacity: off ? 0.35 : pressed ? 0.6 : 1,
              })}
            >
              <T variant={on ? "smallStrong" : "small"} style={{ color: on ? color.onAccent : color.text }}>
                {Number(key.slice(8))}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
