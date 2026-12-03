import { Tabs } from "expo-router";
import { SymbolView } from "expo-symbols";
import { C } from "@/features/ui/theme";

const tabSymbols = {
  home: { ios: "house.fill", android: "home", web: "home" },
  dashboard: { ios: "folder.fill", android: "folder", web: "folder" },
  tasks: { ios: "checklist", android: "task_alt", web: "task_alt" },
  reports: { ios: "chart.bar.fill", android: "bar_chart", web: "bar_chart" },
  profile: { ios: "person.crop.circle.fill", android: "account_circle", web: "account_circle" },
} as const;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: {
          backgroundColor: C.surface,
          borderTopColor: C.line,
          minHeight: 66,
          paddingTop: 6,
          paddingBottom: 6,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700" },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.home} tintColor={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Projects",
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.dashboard} tintColor={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: "Tasks",
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.tasks} tintColor={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: "Reports",
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.reports} tintColor={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.profile} tintColor={color} size={22} />
          ),
        }}
      />
    </Tabs>
  );
}
