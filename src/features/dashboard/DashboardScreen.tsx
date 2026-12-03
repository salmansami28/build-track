import { router } from "expo-router";
import { collection, collectionGroup, onSnapshot } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { db } from "@/firebase/firebase";
import { useAuth } from "@/features/auth/auth-context";
import KeyboardAwareScreen from "@/components/KeyboardAwareScreen";
import { Avatar, Card, EmptyState, Input, LoadingScreen, ProgressBar, StatCard, StatusBadge } from "@/components/ui";
import { formatMoney, getErrorMessage } from "@/features/ui/kit";
import { C, s, spacing } from "@/features/ui/theme";

type ProjectStatus = "On-going" | "On Hold" | "Completed";
type Project = {
  id: string;
  ownerId: string;
  path: string;
  name: string;
  contractingAuthority?: string;
  category?: string;
  budget?: number;
  status?: ProjectStatus;
  endDate?: string;
  spent?: number;
  updatedAt?: { toMillis?: () => number };
  createdAt?: { toMillis?: () => number };
};

const FILTERS: ("All" | ProjectStatus)[] = ["All", "On-going", "On Hold", "Completed"];

function initials(name?: string | null) {
  return name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "BT";
}

export default function DashboardScreen() {
  const { user, canManageProjects } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const firstName = user?.displayName?.trim().split(/\s+/)[0] || "there";

  useEffect(() => {
    if (!user) return;

    let active = true;
    const spentByProject = new Map<string, number>();
    const expenseSubscriptions = new Map<string, () => void>();
    const stopProjects = onSnapshot(
      collectionGroup(db, "projects"),
      (snapshot) => {
        const nextProjects = snapshot.docs.map((item) => ({
          ...item.data(),
          id: item.id,
          ownerId: item.ref.parent.parent?.id || "",
          path: item.ref.path,
          spent: spentByProject.get(item.ref.path) || 0,
        })) as Project[];
        const projectPaths = new Set(nextProjects.map((project) => project.path));
        for (const [id, stop] of expenseSubscriptions) {
          if (!projectPaths.has(id)) {
            stop();
            expenseSubscriptions.delete(id);
            spentByProject.delete(id);
          }
        }

        snapshot.docs.forEach((projectDoc) => {
          if (expenseSubscriptions.has(projectDoc.ref.path)) return;
          const stop = onSnapshot(
            collection(projectDoc.ref, "expenses"),
            (expenses) => {
              const spent = expenses.docs.reduce(
                (total, expense) => total + (Number(expense.data().amount) || 0),
                0,
              );
              spentByProject.set(projectDoc.ref.path, spent);
              if (active) {
                setProjects((current) =>
                  current.map((project) =>
                    project.path === projectDoc.ref.path ? { ...project, spent } : project,
                  ),
                );
              }
            },
            (reason) => {
              if (active) setError(getErrorMessage(reason));
            },
          );
          expenseSubscriptions.set(projectDoc.ref.path, stop);
        });

        nextProjects.sort((a, b) => {
          const aTime = a.updatedAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0;
          const bTime = b.updatedAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });
        setProjects(nextProjects);
        setLoading(false);
        setError("");
      },
      (reason) => {
        setError(getErrorMessage(reason));
        setLoading(false);
      },
    );

    return () => {
      active = false;
      stopProjects();
      expenseSubscriptions.forEach((stop) => stop());
    };
  }, [user]);

  const filteredProjects = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesStatus = filter === "All" || project.status === filter;
      const matchesText =
        !needle || `${project.name} ${project.contractingAuthority || ""}`.toLowerCase().includes(needle);
      return matchesStatus && matchesText;
    });
  }, [filter, projects, query]);

  const activeCount = projects.filter((project) => project.status === "On-going").length;
  const plannedBudget = projects.reduce((total, project) => total + (Number(project.budget) || 0), 0);
  const totalSpent = projects.reduce((total, project) => total + (Number(project.spent) || 0), 0);
  const budgetUsed = plannedBudget ? Math.min(100, Math.round((totalSpent / plannedBudget) * 100)) : 0;

  if (loading) return <LoadingScreen message="Getting your projects..." />;

  return (
    <KeyboardAwareScreen scroll={false} width="list" bottomPadding={spacing.lg}>
      <View style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 92 }}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={{
              backgroundColor: C.primary,
              borderRadius: 22,
              padding: spacing.xl,
              marginBottom: spacing.lg,
            }}
          >
            <View style={s.spread}>
              <View style={{ flex: 1, marginRight: spacing.md }}>
                <Text style={{ color: C.navySoft, fontSize: 11, fontWeight: "700", letterSpacing: 1.1 }}>
                  BUILDTRACK WORKSPACE
                </Text>
                <Text style={{ color: C.white, fontSize: 23, fontWeight: "800", marginTop: spacing.sm }}>
                  Good morning, {firstName}
                </Text>
              </View>
              <Avatar initials={initials(user?.displayName)} onPress={() => router.push("/profile")} />
            </View>
            <View style={[s.spread, { marginTop: spacing.xl }]}>
              <Text style={{ color: C.navySoft, fontSize: 13 }}>Keep every job moving forward.</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/reports")}
                style={({ pressed }) => [
                  {
                    minHeight: 44,
                    borderRadius: 12,
                    backgroundColor: C.surface,
                    paddingHorizontal: spacing.md,
                    alignItems: "center",
                    justifyContent: "center",
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text style={{ color: C.primary, fontSize: 12, fontWeight: "700" }}>Reports  ›</Text>
              </Pressable>
            </View>
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 }}>
            <StatCard label="Total projects" value={String(projects.length)} icon="▦" style={{ marginHorizontal: 5, marginBottom: 10 }} />
            <StatCard label="Active projects" value={String(activeCount)} icon="◉" style={{ marginHorizontal: 5, marginBottom: 10 }} />
            <StatCard label="Planned budget" value={formatMoney(plannedBudget)} icon="¤" style={{ marginHorizontal: 5, marginBottom: 10 }} />
            <StatCard label="Total spent" value={formatMoney(totalSpent)} icon="↗" style={{ marginHorizontal: 5, marginBottom: 10 }} />
          </View>

          <Card style={{ padding: spacing.md, marginTop: spacing.xs }}>
            <View style={[s.spread, { marginBottom: spacing.sm }]}>
              <Text style={{ color: C.muted, fontSize: 12, fontWeight: "600" }}>Overall budget usage</Text>
              <Text style={{ color: C.primary, fontSize: 12, fontWeight: "700" }}>{budgetUsed}%</Text>
            </View>
            <ProgressBar value={budgetUsed} />
          </Card>

          <View style={[s.spread, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>
            <Text style={s.sectionTitle}>Your projects</Text>
            <Text style={s.muted}>{projects.length} total</Text>
          </View>

          <Input
            accessibilityLabel="Search projects"
            icon="⌕"
            onChangeText={setQuery}
            placeholder="Search projects or authorities"
            returnKeyType="search"
            containerStyle={{ marginBottom: spacing.sm }}
            value={query}
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
            {FILTERS.map((item) => {
              const selected = filter === item;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={item}
                  onPress={() => setFilter(item)}
                  style={({ pressed }) => [
                    s.chip,
                    selected && s.chipOn,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Text style={[s.chipText, selected && s.chipTextOn]}>{item}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
          {filteredProjects.map((project) => {
            const budget = Number(project.budget) || 0;
            const spent = Number(project.spent) || 0;
            const used = budget ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
            return (
              <Pressable
                accessibilityRole="button"
                key={project.path}
                onPress={() => router.push({
                  pathname: "/projects/[id]",
                  params: { id: project.id, ownerId: project.ownerId },
                })}
                style={({ pressed }) => [s.card, { padding: spacing.lg }, pressed && { opacity: 0.84 }]}
              >
                <View style={s.spread}>
                  <Text numberOfLines={1} style={{ color: C.primary, fontSize: 16, fontWeight: "700", flex: 1, marginRight: spacing.sm }}>
                    {project.name}
                  </Text>
                  <StatusBadge status={project.status} />
                </View>
                <Text style={{ color: C.accent, fontSize: 12, fontWeight: "700", marginTop: spacing.xs }}>
                  {project.category || "Other"}
                </Text>
                <View style={[s.row, { marginTop: spacing.sm }]}>
                  <Text numberOfLines={1} style={s.muted}>
                    {project.contractingAuthority || "Contracting authority not added"}
                  </Text>
                </View>
                <View style={[s.spread, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>
                  <Text style={s.muted}>Budget used</Text>
                  <Text style={{ color: C.ink, fontSize: 12, fontWeight: "700" }}>
                    {formatMoney(spent)} / {formatMoney(budget)}
                  </Text>
                </View>
                <ProgressBar value={used} />
                <Text style={[s.muted, { marginTop: spacing.md }]}>
                  Target finish · {project.endDate || "Not set"}
                </Text>
              </Pressable>
            );
          })}

          {!filteredProjects.length && !error ? (
            <EmptyState
              title={projects.length ? "No projects match your search" : "Your next project starts here"}
              message={projects.length
                ? "Try another name, contracting authority, or status filter."
                : "Track budgets, tasks, expenses, and progress from one workspace."}
              actionLabel={!projects.length && canManageProjects ? "Create first project" : undefined}
              onAction={!projects.length && canManageProjects ? () => router.push("/projects/new") : undefined}
              icon="⌂"
            />
          ) : null}
        </ScrollView>

        {canManageProjects ? <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add project"
          onPress={() => router.push("/projects/new")}
          style={({ pressed }) => [
            {
              position: "absolute",
              right: spacing.lg,
              bottom: spacing.lg,
              width: 60,
              height: 60,
              borderRadius: 30,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: C.accent,
              elevation: 5,
              shadowColor: C.primary,
              shadowOffset: { width: 0, height: 3 },
              shadowOpacity: 0.22,
              shadowRadius: 7,
            },
            pressed && { opacity: 0.82, transform: [{ scale: 0.96 }] },
          ]}
        >
          <Text style={{ color: C.white, fontSize: 30, lineHeight: 34, fontWeight: "500" }}>+</Text>
        </Pressable> : null}
      </View>
    </KeyboardAwareScreen>
  );
}
