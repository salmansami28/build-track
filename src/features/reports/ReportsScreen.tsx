import { router } from "expo-router";
import { collection, collectionGroup, onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { db } from "@/firebase/firebase";
import { useAuth } from "@/features/auth/auth-context";
import { Card, EmptyState, LoadingScreen, ProgressBar, ScreenHeader, StatusBadge } from "@/components/ui";
import { Screen, formatMoney, getErrorMessage } from "@/features/ui/kit";
import { C, s } from "@/features/ui/theme";

type ReportRow = {
  id: string;
  ownerId: string;
  path: string;
  name: string;
  budget: number;
  spent: number;
  tasks: number;
  completed: number;
  status?: string;
};

export default function ReportsScreen() {
  const { user } = useAuth();
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    const subscriptions = new Map<string, (() => void)[]>();
    const summaries = new Map<string, ReportRow>();

    const publish = (id: string, updates: Partial<ReportRow>) => {
      const current = summaries.get(id);
      if (!current) return;
      const next = { ...current, ...updates };
      summaries.set(id, next);
      if (active) {
        setRows(Array.from(summaries.values()));
        setError("");
      }
    };

    const unsubscribe = onSnapshot(
      collectionGroup(db, "projects"),
      (projects) => {
        const projectPaths = new Set(projects.docs.map((project) => project.ref.path));
        for (const [id, stop] of subscriptions) {
          if (!projectPaths.has(id)) {
            stop.forEach((unsubscribeChild) => unsubscribeChild());
            subscriptions.delete(id);
            summaries.delete(id);
          }
        }

        for (const projectDoc of projects.docs) {
          const project = projectDoc.data();
          const projectKey = projectDoc.ref.path;
          const current = summaries.get(projectKey);
          summaries.set(projectKey, {
            id: projectDoc.id,
            ownerId: projectDoc.ref.parent.parent?.id || "",
            path: projectKey,
            name: String(project.name || "Untitled project"),
            budget: Number(project.budget) || 0,
            status: String(project.status || "Active"),
            spent: current?.spent || 0,
            tasks: current?.tasks || 0,
            completed: current?.completed || 0,
          });

          if (!subscriptions.has(projectKey)) {
            const stopTasks = onSnapshot(
              collection(projectDoc.ref, "tasks"),
              (tasks) => {
                publish(projectKey, {
                  tasks: tasks.size,
                  completed: tasks.docs.filter(
                    (task) => task.data().status === "Completed",
                  ).length,
                });
              },
              (reason) => {
                if (active) setError(getErrorMessage(reason));
              },
            );
            const stopExpenses = onSnapshot(
              collection(projectDoc.ref, "expenses"),
              (expenses) => {
                publish(projectKey, {
                  spent: expenses.docs.reduce(
                    (total, expense) => total + (Number(expense.data().amount) || 0),
                    0,
                  ),
                });
              },
              (reason) => {
                if (active) setError(getErrorMessage(reason));
              },
            );
            subscriptions.set(projectKey, [stopTasks, stopExpenses]);
          }
        }
        setRows(Array.from(summaries.values()));
        setError("");
      },
      (reason) => {
        if (active) setError(getErrorMessage(reason));
      },
    );
    return () => {
      active = false;
      unsubscribe();
      subscriptions.forEach((stop) => stop.forEach((unsubscribeChild) => unsubscribeChild()));
    };
  }, [user]);

  if (rows === null && !error) return <LoadingScreen message="Putting your report together..." />;

  const reportRows = rows || [];
  const totalBudget = reportRows.reduce((total, row) => total + row.budget, 0);
  const totalSpent = reportRows.reduce((total, row) => total + row.spent, 0);
  const tasksDone = reportRows.reduce((total, row) => total + row.completed, 0);
  const taskCount = reportRows.reduce((total, row) => total + row.tasks, 0);
  const overallProgress = taskCount ? Math.round((tasksDone / taskCount) * 100) : 0;
  const budgetPercent = totalBudget ? Math.min(100, Math.round((totalSpent / totalBudget) * 100)) : 0;

  return (
    <Screen>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ marginBottom: 20 }}>
        <Text style={{ color: C.primary, fontSize: 14, fontWeight: "700" }}>‹  Back to workspace</Text>
      </Pressable>
      <ScreenHeader
        eyebrow="A CLEAR LOOK AT THE NUMBERS"
        title="Project reports"
        subtitle="Progress and spending across the work you’re managing."
      />

      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <Card style={{ backgroundColor: C.primary, borderColor: C.primary }}>
        <Text style={{ color: C.navySoft, fontSize: 12, fontWeight: "700" }}>ALL PROJECTS</Text>
        <Text style={{ color: C.white, fontSize: 25, fontWeight: "800", marginTop: 6 }}>
          {reportRows.length} {reportRows.length === 1 ? "project" : "projects"}
        </Text>
        <View style={[s.spread, { marginTop: 17 }]}>
          <Text style={{ color: C.navySoft, fontSize: 12 }}>Total planned budget</Text>
          <Text style={{ color: C.white, fontSize: 14, fontWeight: "700" }}>{formatMoney(totalBudget)}</Text>
        </View>
        <View style={[s.spread, { marginTop: 10 }]}>
          <Text style={{ color: C.navySoft, fontSize: 12 }}>Expenses recorded</Text>
          <Text style={{ color: C.white, fontSize: 14, fontWeight: "700" }}>{formatMoney(totalSpent)}</Text>
        </View>
        <View style={{ height: 1, backgroundColor: C.navySoft, marginVertical: 14 }} />
        <View style={[s.spread, { marginBottom: 8 }]}>
          <Text style={{ color: C.navySoft, fontSize: 12 }}>Overall budget used</Text>
          <Text style={{ color: C.white, fontSize: 12, fontWeight: "700" }}>{budgetPercent}%</Text>
        </View>
        <ProgressBar value={budgetPercent} />
        <Text style={{ color: C.navySoft, fontSize: 12, marginTop: 14 }}>
          Task progress: {tasksDone} of {taskCount} complete ({overallProgress}%)
        </Text>
      </Card>

      <Text style={[s.sectionTitle, { marginTop: 9, marginBottom: 13 }]}>By project</Text>
      {reportRows.map((row) => {
        const progress = row.tasks ? Math.round((row.completed / row.tasks) * 100) : 0;
        const budgetUsed = row.budget ? Math.min(100, Math.round((row.spent / row.budget) * 100)) : 0;
        return (
          <Pressable
            accessibilityRole="button"
            key={row.path}
            onPress={() => router.push({
              pathname: "/projects/[id]",
              params: { id: row.id, ownerId: row.ownerId },
            })}
            style={({ pressed }) => [s.card, pressed && { opacity: 0.84 }]}
          >
            <View style={[s.spread, { marginBottom: 4 }]}>
              <Text style={{ color: C.primary, fontSize: 16, fontWeight: "700", flex: 1, marginRight: 10 }}>
                {row.name}
              </Text>
              <StatusBadge status={row.status} />
            </View>
            <View style={[s.spread, { marginTop: 16, marginBottom: 8 }]}>
              <Text style={s.muted}>Tasks complete</Text>
              <Text style={{ color: C.ink, fontSize: 12, fontWeight: "700" }}>
                {row.completed}/{row.tasks} · {progress}%
              </Text>
            </View>
            <ProgressBar value={progress} />
            <View style={[s.spread, { marginTop: 15, marginBottom: 8 }]}>
              <Text style={s.muted}>Budget used</Text>
              <Text style={{ color: C.ink, fontSize: 12, fontWeight: "700" }}>
                {formatMoney(row.spent)} of {formatMoney(row.budget)}
              </Text>
            </View>
            <ProgressBar value={budgetUsed} />
          </Pressable>
        );
      })}

      {!reportRows.length && !error ? (
        <EmptyState
          title="Your report is ready when you are"
          message="Create a project and BuildTrack will summarize its progress and expenses here."
          icon="▤"
        />
      ) : null}
    </Screen>
  );
}
