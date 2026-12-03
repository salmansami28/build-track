import { useState } from "react";
import { Modal, Platform, Pressable, Text, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Button } from "@/components/ui";
import { C, s, spacing } from "@/features/ui/theme";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

function parseDate(value: string) {
  if (!value) return new Date();
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function DateField({ label, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(parseDate(value));

  const showPicker = () => {
    setDraft(parseDate(value));
    setOpen(true);
  };

  const onNativeChange = (_event: unknown, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setOpen(false);
      if (selectedDate) onChange(formatDate(selectedDate));
      return;
    }
    if (selectedDate) setDraft(selectedDate);
  };

  return (
    <View style={{ flex: 1, marginBottom: spacing.lg }}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value || "not set"}`}
        onPress={showPicker}
        style={({ pressed }) => [
          s.input,
          s.row,
          { justifyContent: "space-between", opacity: pressed ? 0.84 : 1 },
        ]}
      >
        <Text style={{ color: value ? C.ink : C.muted, fontSize: 14 }}>
          {value || "Select date"}
        </Text>
        <Text style={{ color: C.primary, fontSize: 17 }}>▦</Text>
      </Pressable>
      {open && Platform.OS === "android" ? (
        <DateTimePicker
          value={parseDate(value)}
          mode="date"
          display="default"
          onChange={onNativeChange}
        />
      ) : null}
      {Platform.OS === "ios" ? (
        <Modal
          animationType="slide"
          transparent
          visible={open}
          onRequestClose={() => setOpen(false)}
        >
          <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: C.overlay }}>
            <View
              style={{
                backgroundColor: C.surface,
                borderTopLeftRadius: 20,
                borderTopRightRadius: 20,
                padding: spacing.lg,
                paddingBottom: spacing.xxl,
              }}
            >
              <View style={[s.spread, { marginBottom: spacing.md }]}>
                <Text style={s.sectionTitle}>{label}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close date picker"
                  onPress={() => setOpen(false)}
                  style={{ minWidth: 44, minHeight: 44, alignItems: "flex-end", justifyContent: "center" }}
                >
                  <Text style={{ color: C.muted, fontSize: 20 }}>×</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={draft}
                mode="date"
                display="spinner"
                onChange={onNativeChange}
                accentColor={C.accent}
              />
              <Button
                label="Done"
                onPress={() => {
                  onChange(formatDate(draft));
                  setOpen(false);
                }}
                style={{ marginTop: spacing.md }}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
