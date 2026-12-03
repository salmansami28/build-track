import { Stack } from "expo-router";
import { C } from "@/features/ui/theme";

export default function WorkspaceLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: C.canvas },
        animation: "fade",
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="projects" />
    </Stack>
  );
}
