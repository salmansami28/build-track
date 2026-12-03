import { Link, router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { useRef, useState } from "react";
import type { ComponentRef } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { auth } from "@/firebase/auth";
import KeyboardAwareScreen from "@/components/KeyboardAwareScreen";
import { Button, Card, Input } from "@/components/ui";
import { getErrorMessage } from "@/features/ui/kit";
import { C, s, spacing } from "@/features/ui/theme";

export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const signIn = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError("Enter your email and password to continue.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, normalizedEmail, password);
      router.replace("/home");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError("Add your email above, then tap forgot password.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await sendPasswordResetEmail(auth, normalizedEmail);
      setNotice("If an account exists for that email, a reset link is on its way.");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAwareScreen width="form" bottomPadding={spacing.xxl}>
      <View
        style={{
          backgroundColor: C.primary,
          borderRadius: 22,
          padding: spacing.xl,
          paddingTop: spacing.xxl,
          minHeight: 224,
        }}
      >
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            backgroundColor: C.accent,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: spacing.lg,
          }}
        >
          <Text style={{ color: C.white, fontSize: 26, fontWeight: "900" }}>B</Text>
        </View>
        <Text style={{ color: C.white, fontSize: 24, fontWeight: "800" }}>BuildTrack</Text>
        <Text style={{ color: C.navySoft, fontSize: 14, marginTop: spacing.xs }}>
          Built for the people who build.
        </Text>
      </View>

      <Card style={{ marginTop: -24, padding: spacing.xl }}>
        <Text style={[s.heading, { fontSize: 24 }]}>Welcome back</Text>
        <Text style={[s.subheading, { marginBottom: spacing.xl }]}>
          Sign in to keep your projects moving.
        </Text>
        {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
        {notice ? (
          <Text style={{ color: C.green, fontSize: 13, lineHeight: 19, marginBottom: spacing.md }}>
            {notice}
          </Text>
        ) : null}

        <Input
          ref={emailRef}
          label="Email address"
          icon={
            <SymbolView
              name={{ ios: "envelope", android: "mail", web: "mail" }}
              tintColor={C.muted}
              size={18}
            />
          }
          accessibilityLabel="Email address"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          onChangeText={setEmail}
          onSubmitEditing={() => passwordRef.current?.focus()}
          placeholder="your@email.com"
          returnKeyType="next"
          value={email}
        />
        <Input
          ref={passwordRef}
          label="Password"
          icon={
            <SymbolView
              name={{ ios: "lock.fill", android: "lock", web: "lock" }}
              tintColor={C.muted}
              size={18}
            />
          }
          accessibilityLabel="Password"
          autoCapitalize="none"
          autoComplete="current-password"
          onChangeText={setPassword}
          onSubmitEditing={signIn}
          placeholder="Your password"
          returnKeyType="done"
          secureTextEntry
          value={password}
        />
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={resetPassword}
          style={({ pressed }) => [
            { minHeight: 44, alignSelf: "flex-end", justifyContent: "center", marginTop: -spacing.sm },
            pressed && { opacity: 0.75 },
          ]}
        >
          <Text style={{ color: C.primary, fontSize: 13, fontWeight: "700" }}>Forgot password?</Text>
        </Pressable>
        <Button busy={busy} label="Sign in" onPress={signIn} />
      </Card>

      <View style={[s.row, { justifyContent: "center", marginTop: spacing.xl }]}>
        <Text style={s.muted}>New to BuildTrack? </Text>
        <Link href="/sign-up" asChild>
          <Pressable accessibilityRole="link" style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ color: C.primary, fontSize: 14, fontWeight: "700" }}>Create account</Text>
          </Pressable>
        </Link>
      </View>
    </KeyboardAwareScreen>
  );
}
