import { createElement } from "react";
import type { ChangeEvent } from "react";
import { Text, View } from "react-native";
import { C, s, spacing } from "@/features/ui/theme";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

export default function DateField({ label, value, onChange }: Props) {
  const dateInput = createElement("input", {
    type: "date",
    value,
    "aria-label": label,
    onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(event.currentTarget.value),
    style: {
      boxSizing: "border-box",
      width: "100%",
      minHeight: 52,
      borderRadius: 12,
      border: `1px solid ${C.line}`,
      backgroundColor: C.surface,
      color: C.ink,
      fontSize: 14,
      padding: "0 14px",
      fontFamily: "inherit",
    },
  });

  return (
    <View style={{ flex: 1, marginBottom: spacing.lg }}>
      <Text style={s.label}>{label}</Text>
      {dateInput}
    </View>
  );
}
