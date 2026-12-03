import { router } from "expo-router";
import { collection, deleteField, doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import type { ComponentRef } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateField from "@/components/DateField";
import KeyboardAwareScreen from "@/components/KeyboardAwareScreen";
import { Button, Card, Input, LoadingScreen, ScreenHeader } from "@/components/ui";
import { db } from "@/firebase/firebase";
import { useAuth } from "@/features/auth/auth-context";
import { getErrorMessage } from "@/features/ui/kit";
import { C, s, spacing } from "@/features/ui/theme";

type ProjectStatus = "On-going" | "On Hold" | "Completed";
const PROJECT_CATEGORIES = [
  "Buildings",
  "Channels",
  "Generals",
  "PW/ BW/ RW",
  "Roads (PCC)",
  "Water Supply",
  "Other",
] as const;

type FormValues = {
  name: string;
  contractingAuthority: string;
  workOrderNo: string;
  budget: string;
  startDate: string;
  endDate: string;
  status: ProjectStatus;
  category: (typeof PROJECT_CATEGORIES)[number];
};

const EMPTY_FORM: FormValues = {
  name: "",
  contractingAuthority: "",
  workOrderNo: "",
  budget: "",
  startDate: "",
  endDate: "",
  status: "On-going",
  category: "Other",
};
const STATUSES: ProjectStatus[] = ["On-going", "On Hold", "Completed"];

function formatBudget(value: string) {
  const cleaned = value.replace(/[^\d.]/g, "");
  const [whole = "", ...fractionParts] = cleaned.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fractionParts.length ? `${grouped}.${fractionParts.join("")}` : grouped;
}

function statusStyle(status: ProjectStatus) {
  if (status === "Completed") return { color: C.blue, backgroundColor: C.blueSoft };
  if (status === "On Hold") return { color: C.warning, backgroundColor: C.orangeSoft };
  return { color: C.green, backgroundColor: C.greenSoft };
}

export default function ProjectFormScreen({
  projectId,
  ownerId,
}: {
  projectId?: string;
  ownerId?: string;
}) {
  const { user, canManageProjects } = useAuth();
  const insets = useSafeAreaInsets();
  const [values, setValues] = useState<FormValues>(EMPTY_FORM);
  const [loading, setLoading] = useState(Boolean(projectId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const workOrderNoRef = useRef<ComponentRef<typeof TextInput>>(null);
  const authorityRef = useRef<ComponentRef<typeof TextInput>>(null);
  const budgetRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    let active = true;
    if (!projectId) {
      return () => {
        active = false;
      };
    }
    if (!ownerId || !user) return () => {
      active = false;
    };
    const loadProject = async () => {
      try {
        const snapshot = await getDoc(doc(db, "users", ownerId, "projects", projectId));
        if (!snapshot.exists()) {
          if (active) setError("This project could not be found.");
          return;
        }
        const project = snapshot.data();
        if (active) {
          setValues({
            name: String(project.name || ""),
            contractingAuthority: String(project.contractingAuthority || ""),
            workOrderNo: String(project.workOrderNo || ""),
            budget: formatBudget(String(project.budget ?? "")),
            startDate: String(project.startDate || ""),
            endDate: String(project.endDate || ""),
            status: STATUSES.includes(project.status) ? project.status : "On-going",
            category: PROJECT_CATEGORIES.includes(project.category)
              ? project.category
              : "Other",
          });
        }
      } catch (reason) {
        if (active) setError(getErrorMessage(reason));
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadProject();
    return () => {
      active = false;
    };
  }, [ownerId, projectId, user]);

  const setField = (field: keyof FormValues) => (value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const save = async () => {
    const name = values.name.trim();
    const budget = Number(values.budget.replace(/,/g, ""));
    const validDate = (date: string) => !date || /^\d{4}-\d{2}-\d{2}$/.test(date);

    if (!user) return;
    if (!canManageProjects) {
      setError("Only approved administrators can modify projects.");
      return;
    }
    if (projectId && !ownerId) {
      setError("The project owner could not be determined.");
      return;
    }
    if (!name || !values.budget.trim() || !Number.isFinite(budget) || budget < 0) {
      setError("Add a project name and a valid budget (zero or more).");
      return;
    }
    if (!validDate(values.startDate) || !validDate(values.endDate)) {
      setError("Choose valid start and target finish dates, or leave them blank.");
      return;
    }
    if (values.startDate && values.endDate && values.endDate < values.startDate) {
      setError("The target finish date should be after the start date.");
      return;
    }

    setSaving(true);
    setError("");
    const projectRef = projectId && ownerId
      ? doc(db, "users", ownerId, "projects", projectId)
      : doc(collection(db, "users", user.uid, "projects"));
    try {
      const projectData = {
        name,
        contractingAuthority: values.contractingAuthority.trim(),
        workOrderNo: values.workOrderNo.trim(),
        budget,
        startDate: values.startDate.trim(),
        endDate: values.endDate.trim(),
        status: values.status,
        category: values.category,
        updatedAt: serverTimestamp(),
      };
      if (projectId) {
        await updateDoc(projectRef, { ...projectData, location: deleteField() });
      } else {
        await setDoc(projectRef, {
          ...projectData,
          createdAt: serverTimestamp(),
        });
      }
      router.back();
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  if (projectId && !ownerId) {
    return (
      <KeyboardAwareScreen>
        <Text style={s.heading}>Project unavailable</Text>
        <Text style={[s.subheading, { marginBottom: spacing.md }]}>
          The project owner could not be determined.
        </Text>
        <Button label="Back to projects" onPress={() => router.back()} />
      </KeyboardAwareScreen>
    );
  }
  if (!canManageProjects) {
    return (
      <KeyboardAwareScreen>
        <Text style={s.heading}>Administrator access required</Text>
        <Text style={[s.subheading, { marginBottom: spacing.md }]}>
          Only approved administrators can create or edit projects.
        </Text>
        <Button label="Back to projects" onPress={() => router.back()} />
      </KeyboardAwareScreen>
    );
  }
  if (loading) return <LoadingScreen message="Opening project details..." />;

  return (
    <KeyboardAwareScreen scroll={false} width="form" bottomPadding={0}>
      <View style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: spacing.md }}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={({ pressed }) => [
              { minHeight: 44, justifyContent: "center", marginBottom: spacing.sm },
              pressed && { opacity: 0.75 },
            ]}
          >
            <Text style={{ color: C.primary, fontSize: 14, fontWeight: "700" }}>‹  Back to projects</Text>
          </Pressable>
          <ScreenHeader
            eyebrow={projectId ? "KEEP THE DETAILS CURRENT" : "START WITH THE BASICS"}
            title={projectId ? "Edit project" : "New project"}
            subtitle="A few details make it easier to keep the whole job on track."
          />

          {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
          <Card>
            <Text style={[s.sectionTitle, { marginBottom: spacing.lg }]}>Basic info</Text>
            <Input
              ref={nameRef}
              label="Project name *"
              icon="▦"
              accessibilityLabel="Project name"
              autoCapitalize="words"
              onChangeText={setField("name")}
              onSubmitEditing={() => workOrderNoRef.current?.focus()}
              placeholder="e.g. Riverside kitchen renovation"
              returnKeyType="next"
              value={values.name}
            />
            <Input
              ref={workOrderNoRef}
              label="Work order No."
              icon="№"
              accessibilityLabel="Work order number"
              autoCapitalize="characters"
              onChangeText={setField("workOrderNo")}
              onSubmitEditing={() => authorityRef.current?.focus()}
              placeholder="e.g. WO-2026-014"
              returnKeyType="next"
              value={values.workOrderNo}
            />
            <Input
              ref={authorityRef}
              label="Contracting Authority"
              icon="▦"
              accessibilityLabel="Contracting authority"
              autoCapitalize="words"
              onChangeText={setField("contractingAuthority")}
              onSubmitEditing={() => budgetRef.current?.focus()}
              placeholder="e.g. City works department"
              returnKeyType="next"
              value={values.contractingAuthority}
            />
          </Card>

          <Card>
            <Text style={[s.sectionTitle, { marginBottom: spacing.lg }]}>Budget & dates</Text>
            <Input
              ref={budgetRef}
              label="Planned budget (Rs.) *"
              icon="Rs."
              accessibilityLabel="Planned budget in rupees"
              keyboardType="decimal-pad"
              onChangeText={(text) => setField("budget")(formatBudget(text))}
              onSubmitEditing={save}
              placeholder="e.g. 250,000"
              returnKeyType="done"
              value={values.budget}
            />
            <View style={[s.row, { alignItems: "flex-start", marginHorizontal: -spacing.xs }]}>
              <View style={{ flex: 1, marginHorizontal: spacing.xs }}>
                <DateField label="Start date" value={values.startDate} onChange={setField("startDate")} />
              </View>
              <View style={{ flex: 1, marginHorizontal: spacing.xs }}>
                <DateField label="Target finish" value={values.endDate} onChange={setField("endDate")} />
              </View>
            </View>
          </Card>

          <Card>
            <Text style={[s.sectionTitle, { marginBottom: spacing.md }]}>Status</Text>
            <View style={[s.row, { flexWrap: "wrap" }]}>
              {STATUSES.map((status) => {
                const selected = values.status === status;
                const selectedStyle = statusStyle(status);
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={status}
                    onPress={() => setValues((current) => ({ ...current, status }))}
                    style={({ pressed }) => [
                      s.chip,
                      { minHeight: 44, marginBottom: spacing.sm },
                      selected && { backgroundColor: selectedStyle.backgroundColor, borderColor: selectedStyle.color },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Text style={[s.chipText, selected && { color: selectedStyle.color, fontWeight: "700" }]}>
                      {status}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
          <Card>
            <Text style={[s.sectionTitle, { marginBottom: spacing.md }]}>Work category</Text>
            <View style={[s.row, { flexWrap: "wrap" }]}>
              {PROJECT_CATEGORIES.map((category) => {
                const selected = values.category === category;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={category}
                    onPress={() => setValues((current) => ({ ...current, category }))}
                    style={({ pressed }) => [
                      s.chip,
                      { minHeight: 44, marginBottom: spacing.sm },
                      selected && s.chipOn,
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Text style={[s.chipText, selected && s.chipTextOn]}>{category}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
          <Text style={[s.muted, { textAlign: "center", marginTop: spacing.xs, marginBottom: spacing.md }]}>
            Add tasks and record expenses after the project is created.
          </Text>
        </ScrollView>

        <View
          style={{
            paddingTop: spacing.md,
            paddingBottom: Math.max(insets.bottom, spacing.md),
            borderTopWidth: 1,
            borderTopColor: C.line,
            backgroundColor: C.canvas,
          }}
        >
          <Button
            busy={saving}
            label={projectId ? "Save changes" : "Create project"}
            onPress={save}
          />
        </View>
      </View>
    </KeyboardAwareScreen>
  );
}
