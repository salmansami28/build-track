import { router, useLocalSearchParams } from "expo-router";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentRef } from "react";
import { Alert, Platform, Pressable, Text, TextInput, View } from "react-native";
import { db } from "@/firebase/firebase";
import { useAuth } from "@/features/auth/auth-context";
import Screen from "@/components/KeyboardAwareScreen";
import { Button, Card, Input, LoadingScreen, ProgressBar, ScreenHeader, StatusBadge } from "@/components/ui";
import { formatMoney, getErrorMessage } from "@/features/ui/kit";
import { C, s, spacing } from "@/features/ui/theme";

type Project = {
  id: string;
  name: string;
  category?: string;
  contractingAuthority?: string;
  workOrderNo?: string;
  budget?: number;
  startDate?: string;
  endDate?: string;
  status?: string;
};
type TaskStatus = "Pending" | "In Progress" | "Completed";
type Task = { id: string; title: string; status: TaskStatus };
type Expense = { id: string; title: string; amount: number; date: string };
const TASK_STATES: TaskStatus[] = ["Pending", "In Progress", "Completed"];

function confirmDestructive(
  title: string,
  message: string,
  actionLabel: string,
  onConfirm: () => void,
) {
  if (Platform.OS === "web") {
    if (globalThis.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: actionLabel, style: "destructive", onPress: onConfirm },
  ]);
}

export default function ProjectDetailsScreen() {
  const { id, ownerId } = useLocalSearchParams<{ id: string; ownerId: string }>();
  const { user, canManageProjects } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [taskTitle, setTaskTitle] = useState("");
  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const taskTitleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const expenseTitleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const expenseAmountRef = useRef<ComponentRef<typeof TextInput>>(null);

  const projectRef = useMemo(
    () => (user && id && ownerId ? doc(db, "users", ownerId, "projects", id) : null),
    [id, ownerId, user],
  );

  useEffect(() => {
    if (!projectRef) return;
    let receivedProject = false;
    let receivedTasks = false;
    let receivedExpenses = false;
    const markReady = () => {
      if (receivedProject && receivedTasks && receivedExpenses) setLoading(false);
    };
    const projectUnsubscribe = onSnapshot(
      projectRef,
      (snapshot) => {
        setProject(snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as Project) : null);
        receivedProject = true;
        markReady();
      },
      (reason) => {
        setError(getErrorMessage(reason));
        setLoading(false);
      },
    );
    const taskUnsubscribe = onSnapshot(
      collection(projectRef, "tasks"),
      (snapshot) => {
        setTasks(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })) as Task[]);
        receivedTasks = true;
        markReady();
      },
      (reason) => {
        setError(getErrorMessage(reason));
        setLoading(false);
      },
    );
    const expenseUnsubscribe = onSnapshot(
      collection(projectRef, "expenses"),
      (snapshot) => {
        setExpenses(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })) as Expense[]);
        receivedExpenses = true;
        markReady();
      },
      (reason) => {
        setError(getErrorMessage(reason));
        setLoading(false);
      },
    );
    return () => {
      projectUnsubscribe();
      taskUnsubscribe();
      expenseUnsubscribe();
    };
  }, [projectRef]);

  if (id && !ownerId) {
    return (
      <Screen>
        <Text style={s.heading}>Project unavailable</Text>
        <Text style={[s.subheading, { marginBottom: 20 }]}>
          The project owner could not be determined.
        </Text>
        <Button label="Back to projects" onPress={() => router.replace("/dashboard")} />
      </Screen>
    );
  }
  if (loading) return <LoadingScreen message="Loading the project..." />;
  if (!project) {
    return (
      <Screen>
        <Text style={s.heading}>Project unavailable</Text>
        <Text style={[s.subheading, { marginBottom: 20 }]}>
          {error || "This project may have been removed."}
        </Text>
        <Button label="Back to projects" onPress={() => router.replace("/dashboard")} />
      </Screen>
    );
  }
  if (!projectRef) return null;

  const spent = expenses.reduce((total, item) => total + (Number(item.amount) || 0), 0);
  const completedTasks = tasks.filter((task) => task.status === "Completed").length;
  const progress = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const budget = Number(project.budget) || 0;
  const budgetUsed = budget ? Math.min(100, Math.round((spent / budget) * 100)) : 0;

  const addTask = async () => {
    if (!canManageProjects) {
      setError("Only approved administrators can modify projects.");
      return;
    }
    const title = taskTitle.trim();
    if (!title) {
      setError("Give the task a short name first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await addDoc(collection(projectRef, "tasks"), {
        title,
        status: "Pending",
        createdAt: serverTimestamp(),
      });
      setTaskTitle("");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const addExpense = async () => {
    if (!canManageProjects) {
      setError("Only approved administrators can modify projects.");
      return;
    }
    const amount = Number(expenseAmount);
    if (!expenseTitle.trim() || !expenseAmount.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError("Add an expense description and an amount greater than zero.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await addDoc(collection(projectRef, "expenses"), {
        title: expenseTitle.trim(),
        amount,
        date: new Date().toISOString().slice(0, 10),
        createdAt: serverTimestamp(),
      });
      setExpenseTitle("");
      setExpenseAmount("");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const cycleTask = async (task: Task) => {
    if (!canManageProjects) {
      setError("Only approved administrators can modify projects.");
      return;
    }
    const nextIndex = (TASK_STATES.indexOf(task.status) + 1) % TASK_STATES.length;
    try {
      await updateDoc(doc(projectRef, "tasks", task.id), {
        status: TASK_STATES[nextIndex],
        updatedAt: serverTimestamp(),
      });
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  };

  const removeTask = (task: Task) => {
    if (!canManageProjects) return;
    confirmDestructive("Remove task?", `“${task.title}” will be removed from this project.`, "Remove", () => {
      void deleteDoc(doc(projectRef, "tasks", task.id)).catch((reason) =>
        setError(getErrorMessage(reason)),
      );
    });
  };

  const removeExpense = (expense: Expense) => {
    if (!canManageProjects) return;
    confirmDestructive(
      "Remove expense?",
      `“${expense.title}” will be removed from this project.`,
      "Remove",
      () => {
        void deleteDoc(doc(projectRef, "expenses", expense.id)).catch((reason) =>
          setError(getErrorMessage(reason)),
        );
      },
    );
  };

  const removeProject = () => {
    if (!canManageProjects) return;
    confirmDestructive(
      "Delete this project?",
      "Its tasks and expense records will also be deleted.",
      "Delete project",
      () => void deleteProjectData(),
    );
  };

  const deleteProjectData = async () => {
    if (!canManageProjects) {
      setError("Only approved administrators can modify projects.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const [taskSnapshot, expenseSnapshot] = await Promise.all([
        getDocs(collection(projectRef, "tasks")),
        getDocs(collection(projectRef, "expenses")),
      ]);
      const references = [...taskSnapshot.docs, ...expenseSnapshot.docs].map((item) => item.ref);
      for (let index = 0; index < references.length; index += 450) {
        const batch = writeBatch(db);
        references.slice(index, index + 450).forEach((reference) => batch.delete(reference));
        await batch.commit();
      }
      await deleteDoc(projectRef);
      router.replace("/dashboard");
    } catch (reason) {
      setError(getErrorMessage(reason));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: 44, justifyContent: "center", marginBottom: spacing.sm }}>
        <Text style={{ color: C.primary, fontSize: 14, fontWeight: "700" }}>‹  All projects</Text>
      </Pressable>
      <ScreenHeader
        eyebrow="PROJECT OVERVIEW"
        title={project.name}
        subtitle={[project.category || "Other", project.contractingAuthority || "Add a contracting authority"].join(" · ")}
        action={
          canManageProjects ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({
                pathname: "/projects/[id]/edit",
                params: { id: project.id, ownerId },
              })}
              style={({ pressed }) => [s.secondaryButton, pressed && { opacity: 0.8 }]}
            >
              <Text style={s.secondaryButtonText}>Edit</Text>
            </Pressable>
          ) : undefined
        }
      />
      {project.status ? <View style={{ marginBottom: spacing.md }}><StatusBadge status={project.status} /></View> : null}
      <Card>
        <Text style={[s.sectionTitle, { marginBottom: spacing.md }]}>Contract details</Text>
        <Text style={s.label}>Contracting Authority</Text>
        <Text style={[s.muted, { marginBottom: spacing.md }]}>
          {project.contractingAuthority || "Not added"}
        </Text>
        <Text style={s.label}>Work order No.</Text>
        <Text style={[s.muted, { marginBottom: 0 }]}>
          {project.workOrderNo || "Not added"}
        </Text>
      </Card>

      <Card style={{ backgroundColor: C.primary, borderColor: C.primary }}>
        <View style={s.spread}>
          <View>
            <Text style={{ color: C.navySoft, fontSize: 12 }}>PROJECT BUDGET</Text>
            <Text style={{ color: C.white, fontSize: 25, fontWeight: "800", marginTop: 5 }}>
              {formatMoney(budget)}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ color: C.navySoft, fontSize: 12 }}>LEFT TO SPEND</Text>
            <Text style={{ color: C.white, fontSize: 17, fontWeight: "700", marginTop: 8 }}>
              {formatMoney(budget - spent)}
            </Text>
          </View>
        </View>
        <View style={{ marginTop: 18 }}>
          <View style={[s.spread, { marginBottom: 8 }]}>
            <Text style={{ color: C.navySoft, fontSize: 12 }}>Budget used</Text>
            <Text style={{ color: C.white, fontSize: 12, fontWeight: "700" }}>{budgetUsed}%</Text>
          </View>
          <ProgressBar value={budgetUsed} />
        </View>
        <View style={[s.spread, { marginTop: 13 }]}>
          <Text style={{ color: C.navySoft, fontSize: 12 }}>Recorded spending</Text>
          <Text style={{ color: C.white, fontSize: 14, fontWeight: "700" }}>{formatMoney(spent)}</Text>
        </View>
      </Card>

      <Card style={{ padding: spacing.lg }}>
        <View style={s.spread}>
          <Text style={s.sectionTitle}>Work progress</Text>
          <Text style={{ color: C.primary, fontSize: 14, fontWeight: "700" }}>{progress}%</Text>
        </View>
        <View style={{ marginTop: 12 }}>
          <ProgressBar value={progress} />
        </View>
        <Text style={[s.muted, { marginTop: 9 }]}>
          {completedTasks} of {tasks.length} tasks completed
        </Text>
        <Text style={[s.muted, { marginTop: 6 }]}>
          {project.startDate || "Start date not set"}  →  {project.endDate || "Target finish not set"}
        </Text>
      </Card>

      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}

      <View style={[s.spread, { marginTop: 9, marginBottom: 12 }]}>
        <Text style={s.sectionTitle}>Tasks</Text>
        <Text style={s.muted}>{tasks.length} items</Text>
      </View>
      {tasks.length ? tasks.map((task) => (
        <Card key={task.id} style={{ padding: spacing.md }}>
          <View style={s.spread}>
            <Pressable accessibilityRole="button" disabled={!canManageProjects} onPress={() => void cycleTask(task)} style={{ flex: 1, minHeight: 44, justifyContent: "center", marginRight: spacing.sm }}>
              <Text style={{ color: C.ink, fontSize: 14, fontWeight: "600" }}>{task.title}</Text>
              <View style={[s.row, { marginTop: spacing.xs }]}>
                <StatusBadge status={task.status || "Pending"} />
                {canManageProjects ? <Text style={[s.muted, { marginLeft: spacing.sm }]}>Tap to update</Text> : null}
              </View>
            </Pressable>
            {canManageProjects ? (
              <Pressable accessibilityRole="button" onPress={() => removeTask(task)} style={{ minWidth: 56, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: C.red, fontSize: 12, fontWeight: "700" }}>Remove</Text>
              </Pressable>
            ) : null}
          </View>
        </Card>
      )) : (
        <Text style={[s.muted, { marginBottom: 12 }]}>A short task list makes the next steps easy to see.</Text>
      )}
      {canManageProjects ? (
        <Card>
          <Input
            ref={taskTitleRef}
            label="Add a task"
            icon="☑"
            accessibilityLabel="New task title"
            onChangeText={setTaskTitle}
            onSubmitEditing={addTask}
            placeholder="e.g. Confirm tile delivery"
            returnKeyType="done"
            value={taskTitle}
          />
          <Button busy={busy} label="Add task" onPress={addTask} />
        </Card>
      ) : null}

      <View style={[s.spread, { marginTop: 7, marginBottom: 12 }]}>
        <Text style={s.sectionTitle}>Expenses</Text>
        <Text style={s.muted}>{expenses.length} recorded</Text>
      </View>
      {expenses.length ? expenses.map((expense) => (
        <Card key={expense.id} style={{ padding: spacing.md }}>
          <View style={s.spread}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={{ color: C.ink, fontSize: 14, fontWeight: "600" }}>{expense.title}</Text>
              <Text style={[s.muted, { marginTop: 4 }]}>{expense.date || "Date not recorded"}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ color: C.ink, fontSize: 14, fontWeight: "700" }}>
                {formatMoney(Number(expense.amount) || 0)}
              </Text>
              {canManageProjects ? (
                <Pressable accessibilityRole="button" onPress={() => removeExpense(expense)} style={{ minHeight: 44, justifyContent: "center" }}>
                  <Text style={{ color: C.red, fontSize: 12, fontWeight: "700" }}>Remove</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </Card>
      )) : (
        <Text style={[s.muted, { marginBottom: 12 }]}>Add purchases and costs as they happen.</Text>
      )}
      {canManageProjects ? (
        <Card>
          <Input
            ref={expenseTitleRef}
            label="Record an expense"
            icon="¤"
            accessibilityLabel="Expense description"
            onChangeText={setExpenseTitle}
            onSubmitEditing={() => expenseAmountRef.current?.focus()}
            placeholder="e.g. Cement and sand"
            returnKeyType="next"
            value={expenseTitle}
          />
          <Input
            ref={expenseAmountRef}
            icon="Rs."
            accessibilityLabel="Expense amount in rupees"
            keyboardType="decimal-pad"
            onChangeText={setExpenseAmount}
            onSubmitEditing={addExpense}
            placeholder="Amount in rupees"
            returnKeyType="done"
            value={expenseAmount}
          />
          <Button busy={busy} label="Save expense" onPress={addExpense} />
        </Card>
      ) : null}

      {canManageProjects ? (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={removeProject}
          style={{ paddingVertical: 14, alignItems: "center", opacity: busy ? 0.5 : 1 }}
        >
          <Text style={{ color: C.red, fontSize: 13, fontWeight: "700" }}>Delete this project</Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}
