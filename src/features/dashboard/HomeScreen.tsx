import { router } from "expo-router";
import { collectionGroup, onSnapshot } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Avatar, Card, EmptyState, LoadingScreen, ProgressBar, StatCard } from "@/components/ui";
import KeyboardAwareScreen from "@/components/KeyboardAwareScreen";
import { useAuth } from "@/features/auth/auth-context";
import { db } from "@/firebase/firebase";
import { formatMoney, getErrorMessage } from "@/features/ui/kit";
import { C, s, spacing } from "@/features/ui/theme";

type Project = {
  id: string;
  ownerId: string;
  path: string;
  name: string;
  category?: string;
  status?: string;
  budget?: number;
  startDate?: string;
  updatedAt?: { toMillis?: () => number };
  createdAt?: { toMillis?: () => number };
};

const STATUS_ROWS = [
  { label: "On-going", value: "Active", color: C.green },
  { label: "Completed", value: "Completed", color: C.blue },
  { label: "On Hold", value: "On Hold", color: C.muted },
] as const;

function isUpcoming(project: Project) {
  const today = new Date().toISOString().slice(0, 10);
  return project.status === "Upcoming" ||
    (project.status === "Active" && project.startDate !== undefined && project.startDate > today);
}

function projectStatusCount(projects: Project[], status: string) {
  return projects.filter((project) => {
    if (status === "Upcoming") return isUpcoming(project);
    if (status === "Active") return project.status === "Active" && !isUpcoming(project);
    return project.status === status;
  }).length;
}

function getInitials(name?: string | null) {
  return name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "BT";
}

export default function HomeScreen() {
  const { user, canManageProjects } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const firstName = user?.displayName?.trim().split(/\s+/)[0] || "there";

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      collectionGroup(db, "projects"),
      (snapshot) => {
        const nextProjects = snapshot.docs.map((item) => ({
          ...item.data(),
          id: item.id,
          ownerId: item.ref.parent.parent?.id || "",
          path: item.ref.path,
        })) as Project[];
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
  }, [user]);

  const categoryRows = useMemo(() => {
    const categories = new Map<string, { count: number; budget: number }>();
    projects.forEach((project) => {
      const category = project.category?.trim() || "Other";
      const current = categories.get(category) || { count: 0, budget: 0 };
      current.count += 1;
      current.budget += Number(project.budget) || 0;
      categories.set(category, current);
    });
    return Array.from(categories.entries())
      .map(([category, summary]) => ({ category, ...summary }))
      .sort((a, b) => b.budget - a.budget);
  }, [projects]);

  if (loading) return <LoadingScreen message="Getting your workspace ready..." />;

  const totalBudget = projects.reduce((total, project) => total + (Number(project.budget) || 0), 0);
  const activeCount = projectStatusCount(projects, "Active");
  const completedCount = projectStatusCount(projects, "Completed");
  const maxCategoryBudget = Math.max(...categoryRows.map((row) => row.budget), 1);

  return (
    <KeyboardAwareScreen>
      <View style={[s.spread, { marginBottom: spacing.xl }]}>
        <View style={{ flex: 1, marginRight: spacing.md }}>
          <Text style={s.eyebrow}>BUILDTRACK WORKSPACE</Text>
          <Text style={[s.heading, { marginTop: spacing.xs }]}>Good morning, {firstName}</Text>
          <Text style={s.subheading}>A clear view of every project in progress.</Text>
        </View>
        <Avatar initials={getInitials(user?.displayName)} onPress={() => router.push("/profile")} />
      </View>

      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 }}>
        <StatCard label="Total projects" value={String(projects.length)} style={{ marginHorizontal: 5, marginBottom: 10 }} />
        <StatCard label="Ongoing" value={String(activeCount)} style={{ marginHorizontal: 5, marginBottom: 10 }} />
        <StatCard label="Completed" value={String(completedCount)} style={{ marginHorizontal: 5, marginBottom: 10 }} />
        <StatCard label="Total contract value" value={formatMoney(totalBudget)} style={{ marginHorizontal: 5, marginBottom: 10 }} />
      </View>

      <Card>
        <Text style={[s.sectionTitle, { marginBottom: spacing.lg }]}>Projects by status</Text>
        {STATUS_ROWS.map((row) => {
          const count = projectStatusCount(projects, row.value);
          const percent = projects.length ? Math.round((count / projects.length) * 100) : 0;
          return (
            <View key={row.label} style={{ marginBottom: spacing.md }}>
              <View style={[s.spread, { marginBottom: spacing.xs }]}>
                <View style={s.row}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: row.color, marginRight: spacing.sm }} />
                  <Text style={{ color: C.ink, fontSize: 13, fontWeight: "600" }}>{row.label}</Text>
                </View>
                <Text style={{ color: C.primary, fontSize: 13, fontWeight: "700" }}>
                  {count} <Text style={s.muted}>({percent}%)</Text>
                </Text>
              </View>
              <View style={s.progressTrack}>
                <View style={{ width: `${percent}%`, height: "100%", backgroundColor: row.color, borderRadius: 999 }} />
              </View>
            </View>
          );
        })}
      </Card>

      <Card>
        <View style={[s.spread, { marginBottom: spacing.lg }]}>
          <View style={{ flex: 1, marginRight: spacing.sm }}>
            <Text style={s.sectionTitle}>Contract value by category</Text>
            <Text style={[s.muted, { marginTop: spacing.xs }]}>Planned project budgets</Text>
          </View>
          <Text style={{ color: C.primary, fontSize: 13, fontWeight: "700" }}>{formatMoney(totalBudget)}</Text>
        </View>
        {categoryRows.length ? categoryRows.map((row) => (
          <View key={row.category} style={{ marginBottom: spacing.md }}>
            <View style={[s.spread, { marginBottom: spacing.xs }]}>
              <Text numberOfLines={1} style={{ color: C.ink, fontSize: 13, fontWeight: "600", flex: 1, marginRight: spacing.sm }}>
                {row.category} · {row.count} {row.count === 1 ? "project" : "projects"}
              </Text>
              <Text style={{ color: C.primary, fontSize: 12, fontWeight: "700" }}>{formatMoney(row.budget)}</Text>
            </View>
            <ProgressBar value={(row.budget / maxCategoryBudget) * 100} />
          </View>
        )) : (
          <Text style={s.muted}>Add projects to see contract values by category.</Text>
        )}
      </Card>

      <View style={[s.spread, { marginBottom: spacing.sm }]}>
        <Text style={s.sectionTitle}>Recent projects</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/dashboard")}
          style={{ minHeight: 44, justifyContent: "center", paddingLeft: spacing.md }}
        >
          <Text style={{ color: C.accent, fontSize: 13, fontWeight: "700" }}>View all</Text>
        </Pressable>
      </View>
      {projects.slice(0, 3).map((project) => (
        <Pressable
          accessibilityRole="button"
          key={project.path}
          onPress={() => router.push({
            pathname: "/projects/[id]",
            params: { id: project.id, ownerId: project.ownerId },
          })}
          style={({ pressed }) => [s.card, pressed && { opacity: 0.84 }]}
        >
          <View style={[s.spread, { marginBottom: spacing.xs }]}>
            <Text numberOfLines={1} style={{ color: C.primary, fontSize: 15, fontWeight: "700", flex: 1, marginRight: spacing.sm }}>
              {project.name}
            </Text>
            <Text style={{ color: C.muted, fontSize: 11, fontWeight: "700" }}>{project.status || "Active"}</Text>
          </View>
          <Text style={s.muted}>{project.category || "Other"} · {formatMoney(Number(project.budget) || 0)}</Text>
        </Pressable>
      ))}
      {!projects.length && !error ? (
        <EmptyState
          title={canManageProjects ? "Start with your first project" : "No projects yet"}
          message={canManageProjects
            ? "Add the project name, category, budget, and dates to start tracking progress."
            : "Approved projects will appear here."}
          actionLabel={canManageProjects ? "Create project" : undefined}
          onAction={canManageProjects ? () => router.push("/projects/new") : undefined}
          icon="⌂"
        />
      ) : null}
    </KeyboardAwareScreen>
  );
}
