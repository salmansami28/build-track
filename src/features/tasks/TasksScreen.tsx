import { router } from "expo-router";
import {
  collection,
  collectionGroup,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Card, EmptyState, LoadingScreen, ScreenHeader, StatusBadge } from "@/components/ui";
import KeyboardAwareScreen from "@/components/KeyboardAwareScreen";
import { useAuth } from "@/features/auth/auth-context";
import { db } from "@/firebase/firebase";
import { getErrorMessage } from "@/features/ui/kit";
import { C, s, spacing } from "@/features/ui/theme";

type TaskStatus = "Pending" | "In Progress" | "Completed";
type TaskRow = {
  id: string;
  title: string;
  status: TaskStatus;
  projectId: string;
  projectOwnerId: string;
  projectName: string;
};
type ProjectSummary = { id: string; ownerId: string; name: string };
const TASK_STATES: TaskStatus[] = ["Pending", "In Progress", "Completed"];
const FILTERS = ["All", ...TASK_STATES] as const;
type Filter = (typeof FILTERS)[number];

export default function TasksScreen() {
  const { user, canManageProjects } = useAuth();
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [filter, setFilter] = useState<Filter>("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    let projectsReceived = false;
    const projectsById = new Map<string, ProjectSummary>();
    const tasksByProject = new Map<string, TaskRow[]>();
    const subscriptions = new Map<string, () => void>();

    const publish = () => {
      if (!active) return;
      setTasks(Array.from(tasksByProject.values()).flat());
      if (projectsReceived) setLoading(false);
    };

    const stopProjects = onSnapshot(
      collectionGroup(db, "projects"),
      (projectSnapshot) => {
        const currentPaths = new Set(projectSnapshot.docs.map((project) => project.ref.path));
        for (const [id, stop] of subscriptions) {
          if (!currentPaths.has(id)) {
            stop();
            subscriptions.delete(id);
            tasksByProject.delete(id);
            projectsById.delete(id);
          }
        }

        projectSnapshot.docs.forEach((projectDoc) => {
          const projectName = String(projectDoc.data().name || "Untitled project");
          const projectKey = projectDoc.ref.path;
          const project = {
            id: projectDoc.id,
            ownerId: projectDoc.ref.parent.parent?.id || "",
            name: projectName,
          };
          projectsById.set(projectKey, project);
          if (subscriptions.has(projectKey)) {
            const existing = tasksByProject.get(projectKey) || [];
            tasksByProject.set(
              projectKey,
              existing.map((task) => ({ ...task, projectName })),
            );
            return;
          }

          const stop = onSnapshot(
            collection(projectDoc.ref, "tasks"),
            (taskSnapshot) => {
              const project = projectsById.get(projectKey);
              if (!project) return;
              tasksByProject.set(
                projectKey,
                taskSnapshot.docs.map((taskDoc) => {
                  const data = taskDoc.data();
                  return {
                    id: taskDoc.id,
                    title: String(data.title || "Untitled task"),
                    status: TASK_STATES.includes(data.status) ? data.status : "Pending",
                    projectId: project.id,
                    projectOwnerId: project.ownerId,
                    projectName: project.name,
                  };
                }),
              );
              publish();
            },
            (reason) => {
              if (active) setError(getErrorMessage(reason));
            },
          );
          subscriptions.set(projectKey, stop);
        });

        projectsReceived = true;
        publish();
        setError("");
      },
      (reason) => {
        if (active) {
          setError(getErrorMessage(reason));
          setLoading(false);
        }
      },
    );

    return () => {
      active = false;
      stopProjects();
      subscriptions.forEach((stop) => stop());
    };
  }, [user]);

  const filteredTasks = useMemo(
    () => filter === "All" ? tasks : tasks.filter((task) => task.status === filter),
    [filter, tasks],
  );

  const cycleStatus = async (task: TaskRow) => {
    if (!user || !canManageProjects) return;
    const nextIndex = (TASK_STATES.indexOf(task.status) + 1) % TASK_STATES.length;
    setError("");
    try {
      await updateDoc(
        doc(db, "users", task.projectOwnerId, "projects", task.projectId, "tasks", task.id),
        { status: TASK_STATES[nextIndex], updatedAt: serverTimestamp() },
      );
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  };

  if (loading) return <LoadingScreen message="Loading your tasks..." />;

  return (
    <KeyboardAwareScreen>
      <ScreenHeader
        eyebrow="KEEP THE NEXT STEPS MOVING"
        title="Tasks"
        subtitle="Tasks from all your projects, together in one place."
      />
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <View style={[s.row, { flexWrap: "wrap", marginBottom: spacing.md }]}>
        {FILTERS.map((item) => {
          const selected = filter === item;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={item}
              onPress={() => setFilter(item)}
              style={({ pressed }) => [s.chip, selected && s.chipOn, pressed && { opacity: 0.8 }]}
            >
              <Text style={[s.chipText, selected && s.chipTextOn]}>{item}</Text>
            </Pressable>
          );
        })}
      </View>

      {filteredTasks.map((task) => (
        <Card key={`${task.projectOwnerId}-${task.projectId}-${task.id}`} style={{ padding: spacing.md }}>
          <View style={[s.spread, { alignItems: "flex-start" }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({
                pathname: "/projects/[id]",
                params: { id: task.projectId, ownerId: task.projectOwnerId },
              })}
              style={({ pressed }) => [
                { flex: 1, minHeight: 46, justifyContent: "center", marginRight: spacing.sm },
                pressed && { opacity: 0.75 },
              ]}
            >
              <Text style={{ color: C.ink, fontSize: 15, fontWeight: "700" }}>{task.title}</Text>
              <Text numberOfLines={1} style={[s.muted, { marginTop: spacing.xs }]}>{task.projectName}</Text>
            </Pressable>
            {canManageProjects ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Change ${task.title} status`}
                onPress={() => void cycleStatus(task)}
                style={({ pressed }) => [pressed && { opacity: 0.75 }]}
              >
                <StatusBadge status={task.status} />
              </Pressable>
            ) : <StatusBadge status={task.status} />}
          </View>
          {canManageProjects ? (
            <Text style={{ color: C.accent, fontSize: 11, fontWeight: "700", marginTop: spacing.xs }}>
              Tap status to update
            </Text>
          ) : null}
        </Card>
      ))}

      {!filteredTasks.length && !error ? (
        <EmptyState
          title={tasks.length ? "No tasks in this status" : "No tasks yet"}
          message={tasks.length
            ? "Choose another status filter to see more tasks."
            : "Open a project to add its first task. Tasks from every project will appear here."}
          actionLabel={!tasks.length ? "View projects" : undefined}
          onAction={!tasks.length ? () => router.push("/dashboard") : undefined}
          icon="☑"
        />
      ) : null}
    </KeyboardAwareScreen>
  );
}
