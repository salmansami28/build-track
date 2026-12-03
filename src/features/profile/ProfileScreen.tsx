import Constants from "expo-constants";
import { router } from "expo-router";
import { sendPasswordResetEmail, signOut, updateProfile } from "firebase/auth";
import { collectionGroup, onSnapshot, serverTimestamp, setDoc, doc } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import type { ComponentRef } from "react";
import { Alert, Platform, Pressable, Text, TextInput, View } from "react-native";
import KeyboardAwareScreen from "@/components/KeyboardAwareScreen";
import { Avatar, Button, Card, Input, LoadingScreen, ScreenHeader, StatCard } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-context";
import { auth } from "@/firebase/auth";
import { db } from "@/firebase/firebase";
import { getErrorMessage } from "@/features/ui/kit";
import { C, s, spacing } from "@/features/ui/theme";

type ProjectStats = {
  total: number;
  active: number;
  completed: number;
};

function getInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "BT";
}

function confirmLogout(onConfirm: () => void) {
  const title = "Log out?";
  const message = "Are you sure you want to log out of BuildTrack?";
  if (Platform.OS === "web") {
    if (globalThis.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: "Log out", style: "destructive", onPress: onConfirm },
  ]);
}

export default function ProfileScreen() {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.displayName || "");
  const [editing, setEditing] = useState(false);
  const [stats, setStats] = useState<ProjectStats>({ total: 0, active: 0, completed: 0 });
  const [loadingStats, setLoadingStats] = useState(true);
  const [busyAction, setBusyAction] = useState<"name" | "password" | "logout" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      collectionGroup(db, "projects"),
      (snapshot) => {
        const projects = snapshot.docs.map((project) => project.data());
        setStats({
          total: projects.length,
          active: projects.filter((project) => project.status === "Active").length,
          completed: projects.filter((project) => project.status === "Completed").length,
        });
        setLoadingStats(false);
      },
      (reason) => {
        setError(getErrorMessage(reason));
        setLoadingStats(false);
      },
    );
  }, [user]);

  if (!user) return <LoadingScreen message="Opening your profile..." />;

  const memberSince = user.metadata.creationTime
    ? new Date(user.metadata.creationTime).toLocaleDateString()
    : "Unavailable";

  const saveName = async () => {
    const updatedName = name.trim();
    if (!updatedName || updatedName.length > 80) {
      setError("Enter a name between 1 and 80 characters.");
      return;
    }

    setBusyAction("name");
    setError("");
    setNotice("");
    try {
      await updateProfile(user, { displayName: updatedName });
      await setDoc(
        doc(db, "users", user.uid),
        {
          fullName: updatedName,
          email: user.email || "",
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      await refreshUser();
      setName(updatedName);
      setEditing(false);
      setNotice("Your profile name has been updated.");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusyAction(null);
    }
  };

  const sendPasswordReset = async () => {
    if (!user.email) {
      setError("There is no email address on this account to send a password reset to.");
      return;
    }
    setBusyAction("password");
    setError("");
    setNotice("");
    try {
      await sendPasswordResetEmail(auth, user.email);
      setNotice(`Password reset instructions were sent to ${user.email}.`);
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusyAction(null);
    }
  };

  const logOut = async () => {
    setBusyAction("logout");
    setError("");
    try {
      await signOut(auth);
      router.replace("/sign-in");
    } catch (reason) {
      setError(getErrorMessage(reason));
      setBusyAction(null);
    }
  };

  const onLogoutPress = () => confirmLogout(() => void logOut());

  return (
    <KeyboardAwareScreen width="list">
      <View
        style={{
          backgroundColor: C.primary,
          borderRadius: 22,
          padding: spacing.xl,
          alignItems: "center",
          marginBottom: spacing.xl,
        }}
      >
        <Avatar initials={getInitials(name || user.email || "")} size={78} />
        <Text style={{ color: C.white, fontSize: 22, fontWeight: "800", marginTop: spacing.md }}>
          {name || "BuildTrack member"}
        </Text>
        <Text style={{ color: C.navySoft, fontSize: 14, marginTop: spacing.xs }}>
          {user.email || "No email address"}
        </Text>
      </View>

      <ScreenHeader title="Profile" subtitle="Your account and project activity." />
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      {notice ? (
        <Text accessibilityRole="status" style={{ color: C.green, fontSize: 13, marginBottom: spacing.md }}>
          {notice}
        </Text>
      ) : null}

      <Card>
        <View style={[s.spread, { marginBottom: spacing.lg }]}>
          <Text style={s.sectionTitle}>Account information</Text>
          {!editing ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setName(user.displayName || "");
                setEditing(true);
                setTimeout(() => nameRef.current?.focus(), 0);
              }}
              style={({ pressed }) => [
                { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.sm },
                pressed && { opacity: 0.75 },
              ]}
            >
              <Text style={{ color: C.primary, fontSize: 13, fontWeight: "700" }}>Edit profile</Text>
            </Pressable>
          ) : null}
        </View>

        {editing ? (
          <>
            <Input
              ref={nameRef}
              label="Name"
              icon="◉"
              accessibilityLabel="Profile name"
              autoCapitalize="words"
              onChangeText={setName}
              onSubmitEditing={saveName}
              placeholder="Your name"
              returnKeyType="done"
              value={name}
            />
            <View style={[s.row, { marginTop: spacing.xs }]}>
              <Button
                busy={busyAction === "name"}
                label="Save name"
                onPress={saveName}
                style={{ flex: 1, marginRight: spacing.sm }}
              />
              <Button
                label="Cancel"
                onPress={() => {
                  setEditing(false);
                  setName(user.displayName || "");
                }}
                variant="secondary"
                style={{ flex: 1 }}
              />
            </View>
          </>
        ) : (
          <>
            <Text style={s.label}>Name</Text>
            <Text style={{ color: C.ink, fontSize: 15, marginBottom: spacing.lg }}>
              {name || "Not set"}
            </Text>
          </>
        )}

        <Text style={s.label}>Email</Text>
        <Text style={{ color: C.ink, fontSize: 15, marginBottom: spacing.lg }}>
          {user.email || "Not set"}
        </Text>
        <Text style={s.label}>Member since</Text>
        <Text style={{ color: C.ink, fontSize: 15 }}>{memberSince}</Text>
      </Card>

      <Card>
        <Text style={[s.sectionTitle, { marginBottom: spacing.md }]}>Project activity</Text>
        {loadingStats ? (
          <View style={{ minHeight: 60, justifyContent: "center" }}>
            <LoadingScreen message="Loading project stats..." />
          </View>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 }}>
            <StatCard label="Total" value={String(stats.total)} style={{ marginHorizontal: 5, marginBottom: 0 }} />
            <StatCard label="Active" value={String(stats.active)} style={{ marginHorizontal: 5, marginBottom: 0 }} />
            <StatCard label="Completed" value={String(stats.completed)} style={{ marginHorizontal: 5, marginBottom: 0 }} />
          </View>
        )}
      </Card>

      <Card>
        <Text style={[s.sectionTitle, { marginBottom: spacing.sm }]}>Security</Text>
        <Text style={[s.muted, { marginBottom: spacing.md }]}>
          Send a secure password reset link to your account email.
        </Text>
        <Button
          busy={busyAction === "password"}
          label="Change password"
          onPress={sendPasswordReset}
          variant="secondary"
        />
      </Card>

      <Button
        busy={busyAction === "logout"}
        disabled={busyAction !== null && busyAction !== "logout"}
        label="Log out"
        onPress={onLogoutPress}
        variant="danger"
      />
      <Text style={[s.muted, { textAlign: "center", fontSize: 12, marginTop: spacing.lg }]}>
        BuildTrack · v{Constants.expoConfig?.version || "1.0.0"}
      </Text>
    </KeyboardAwareScreen>
  );
}
