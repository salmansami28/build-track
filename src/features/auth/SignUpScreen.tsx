import { Link, router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useRef, useState } from "react";
import type { ComponentRef } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import KeyboardAwareScreen from "@/components/KeyboardAwareScreen";
import { Button, Card, Input } from "@/components/ui";
import { auth } from "@/firebase/auth";
import { db } from "@/firebase/firebase";
import { getErrorMessage } from "@/features/ui/kit";
import { C, s, spacing } from "@/features/ui/theme";

export default function SignUpScreen() {
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const companyRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const createAccount = async () => {
    const name = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    if (!name || !normalizedEmail || password.length < 6) {
      setError("Add your name and email, and choose a password with at least 6 characters.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
      await updateProfile(credential.user, { displayName: name });
      await setDoc(doc(db, "users", credential.user.uid), {
        fullName: name,
        companyName: company.trim(),
        email: normalizedEmail,
        role: "user",
        status: "pending",
        createdAt: serverTimestamp(),
      });
      router.replace("/home");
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
          minHeight: 208,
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
          Start with a clearer view of every job.
        </Text>
      </View>

      <Card style={{ marginTop: -24, padding: spacing.xl }}>
        <Text style={[s.heading, { fontSize: 24 }]}>Create your account</Text>
        <Text style={[s.subheading, { marginBottom: spacing.xl }]}>
          Bring your projects and crew into one place.
        </Text>
        {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
        <Input
          ref={nameRef}
          label="Your name"
          icon={
            <SymbolView
              name={{ ios: "person.fill", android: "person", web: "person" }}
              tintColor={C.muted}
              size={18}
            />
          }
          accessibilityLabel="Your name"
          autoComplete="name"
          autoCapitalize="words"
          onChangeText={setFullName}
          onSubmitEditing={() => companyRef.current?.focus()}
          placeholder="e.g. Atal Khan"
          returnKeyType="next"
          value={fullName}
        />
        <Input
          ref={companyRef}
          label="Company or crew name · optional"
          icon={
            <SymbolView
              name={{ ios: "building.2.fill", android: "business", web: "business" }}
              tintColor={C.muted}
              size={18}
            />
          }
          accessibilityLabel="Company or crew name"
          autoCapitalize="words"
          onChangeText={setCompany}
          onSubmitEditing={() => emailRef.current?.focus()}
          placeholder="e.g. Khan & Sons Construction"
          returnKeyType="next"
          value={company}
        />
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
          autoComplete="new-password"
          onChangeText={setPassword}
          onSubmitEditing={createAccount}
          placeholder="At least 6 characters"
          returnKeyType="done"
          secureTextEntry
          value={password}
        />
        <Button busy={busy} label="Create account" onPress={createAccount} />
      </Card>

      <View style={[s.row, { justifyContent: "center", marginTop: spacing.lg }]}>
        <Text style={s.muted}>Already have an account? </Text>
        <Link href="/sign-in" asChild>
          <Pressable accessibilityRole="link" style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ color: C.primary, fontSize: 14, fontWeight: "700" }}>Sign in</Text>
          </Pressable>
        </Link>
      </View>
    </KeyboardAwareScreen>
  );
}
