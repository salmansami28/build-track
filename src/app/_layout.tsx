import { Stack } from "expo-router";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { SafeAreaView, Text, View } from "react-native";
import { auth } from "@/firebase/auth";
import { db } from "@/firebase/firebase";
import { AuthContext, type AccountProfile } from "@/features/auth/auth-context";
import { Button, LoadingScreen, getErrorMessage } from "@/features/ui/kit";
import { C } from "@/features/ui/theme";

function AppNavigator() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authAttempt, setAuthAttempt] = useState(0);
  const refreshUser = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setUser(null);
      return;
    }
    await currentUser.reload();
    setUser(auth.currentUser);
  };

  useEffect(
    () => {
      let stopProfile: (() => void) | null = null;
      const stopAuth = onAuthStateChanged(
        auth,
        (nextUser) => {
          stopProfile?.();
          stopProfile = null;
          setUser(nextUser);
          setProfile(null);
          setAuthError("");
          if (!nextUser) {
            setLoading(false);
            return;
          }
          setLoading(true);
          stopProfile = onSnapshot(
            doc(db, "users", nextUser.uid),
            (snapshot) => {
              if (!snapshot.exists()) {
                setAuthError("Your account profile is missing. Ask an administrator to verify your account.");
                setLoading(false);
                return;
              }
              const data = snapshot.data();
              setProfile({
                role: typeof data.role === "string" ? data.role : "user",
                status: typeof data.status === "string" ? data.status : "pending",
              });
              setLoading(false);
            },
            (reason) => {
              setAuthError(getErrorMessage(reason));
              setLoading(false);
            },
          );
        },
        (reason) => {
          setAuthError(getErrorMessage(reason));
          setLoading(false);
        },
      );
      return () => {
        stopAuth();
        stopProfile?.();
      };
    },
    [authAttempt],
  );

  if (loading) {
    return <LoadingScreen message="Getting your workspace ready..." />;
  }
  if (authError) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: C.canvas,
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View style={{ backgroundColor: C.surface, borderRadius: 20, padding: 22 }}>
          <Text style={{ color: C.ink, fontSize: 20, fontWeight: "800" }}>
            Couldn’t check your sign-in
          </Text>
          <Text style={{ color: C.muted, fontSize: 14, lineHeight: 21, marginTop: 9, marginBottom: 18 }}>
            {authError}
          </Text>
          <Button
            label="Try again"
            onPress={() => {
              setLoading(true);
              setAuthAttempt((attempt) => attempt + 1);
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const isApproved = profile?.status === "approved";
  const canManageProjects = isApproved && profile?.role === "admin";

  if (user && !isApproved) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: C.canvas,
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View style={{ backgroundColor: C.surface, borderRadius: 20, padding: 22 }}>
          <Text style={{ color: C.ink, fontSize: 20, fontWeight: "800" }}>
            Account awaiting approval
          </Text>
          <Text style={{ color: C.muted, fontSize: 14, lineHeight: 21, marginTop: 9, marginBottom: 18 }}>
            An administrator must approve this account before it can view projects.
          </Text>
          <Button
            label="Sign out"
            onPress={() => void signOut(auth).catch((reason) => setAuthError(getErrorMessage(reason)))}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <AuthContext.Provider value={{ user, profile, isApproved, canManageProjects, refreshUser }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: C.canvas },
          animation: "fade",
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Protected guard={!user} redirectTo="/home">
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={Boolean(user)} redirectTo="/sign-in">
          <Stack.Screen name="(app)" />
        </Stack.Protected>
      </Stack>
    </AuthContext.Provider>
  );
}

export default function RootLayout() {
  return <AppNavigator />;
}
