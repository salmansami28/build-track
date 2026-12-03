import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { s } from "@/features/ui/theme";

type Props = {
  children: ReactNode;
  scroll?: boolean;
  width?: "form" | "list" | "wide";
  keyboardVerticalOffset?: number;
  bottomPadding?: number;
};

const maxWidths = { form: 480, list: 720, wide: 960 } as const;

export default function KeyboardAwareScreen({
  children,
  scroll = true,
  width = "list",
  keyboardVerticalOffset = 0,
  bottomPadding = 32,
}: Props) {
  const contentStyle = [
    s.content,
    { maxWidth: maxWidths[width] },
  ];

  return (
    <SafeAreaView style={s.safe} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={s.page}
        behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined}
        keyboardVerticalOffset={keyboardVerticalOffset}
      >
        {scroll ? (
          <ScrollView
            style={s.page}
            contentContainerStyle={[s.scroll, { flexGrow: 1, paddingBottom: bottomPadding }]}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
            showsVerticalScrollIndicator={false}
          >
            <View style={contentStyle}>{children}</View>
          </ScrollView>
        ) : (
          <View style={[s.page, s.scroll, { paddingBottom: bottomPadding }]}>
            <View style={[contentStyle, { flex: 1 }]}>{children}</View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
