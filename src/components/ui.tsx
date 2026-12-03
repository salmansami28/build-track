import { forwardRef, useState } from "react";
import type { ComponentRef, ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import type { TextInputProps, ViewStyle, StyleProp } from "react-native";
import { C, radius, s, spacing, typography } from "@/features/ui/theme";

type ButtonVariant = "primary" | "secondary" | "danger";

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  secondary?: boolean;
  disabled?: boolean;
  busy?: boolean;
  style?: ViewStyle;
};

export function Button({
  label,
  onPress,
  variant,
  secondary = false,
  disabled = false,
  busy = false,
  style,
}: ButtonProps) {
  const resolvedVariant = variant || (secondary ? "secondary" : "primary");
  const buttonStyle =
    resolvedVariant === "danger"
      ? s.dangerButton
      : resolvedVariant === "secondary"
        ? s.secondaryButton
        : s.button;
  const textStyle =
    resolvedVariant === "danger"
      ? s.dangerButtonText
      : resolvedVariant === "secondary"
        ? s.secondaryButtonText
        : s.buttonText;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        buttonStyle,
        style,
        (disabled || busy) && { opacity: 0.58 },
        pressed && !disabled && !busy && { opacity: 0.82 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={resolvedVariant === "primary" ? C.white : C.primary} />
      ) : (
        <Text style={textStyle}>{label}</Text>
      )}
    </Pressable>
  );
}

type InputProps = TextInputProps & {
  label?: string;
  icon?: ReactNode;
  error?: string;
  containerStyle?: ViewStyle;
};

export const Input = forwardRef<ComponentRef<typeof TextInput>, InputProps>(function Input(
  { label, icon, error, containerStyle, secureTextEntry, style, ...inputProps },
  ref,
) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = Boolean(secureTextEntry);

  return (
    <View style={[{ marginBottom: spacing.lg }, containerStyle]}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View
        style={[
          s.row,
          {
            minHeight: 52,
            borderRadius: radius.input,
            borderWidth: 1,
            borderColor: error ? C.red : C.line,
            backgroundColor: C.surface,
            paddingLeft: spacing.md,
          },
        ]}
      >
        {icon ? (
          <View
            accessible={false}
            style={{ width: 26, alignItems: "center", justifyContent: "center" }}
          >
            {typeof icon === "string" ? (
              <Text style={{ color: C.muted, fontSize: 17, textAlign: "center" }}>
                {icon}
              </Text>
            ) : (
              icon
            )}
          </View>
        ) : null}
        <TextInput
          ref={ref}
          {...inputProps}
          secureTextEntry={isPassword && !passwordVisible}
          placeholderTextColor={C.muted}
          style={[
            {
              flex: 1,
              minHeight: 50,
              color: C.ink,
              fontSize: 15,
              paddingHorizontal: spacing.sm,
            },
            style,
          ]}
        />
        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={passwordVisible ? "Hide password" : "Show password"}
            onPress={() => setPasswordVisible((visible) => !visible)}
            style={{ minWidth: 44, minHeight: 48, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ color: C.primary, fontSize: 12, fontWeight: "700" }}>
              {passwordVisible ? "Hide" : "Show"}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={{ color: C.red, fontSize: 12, marginTop: spacing.xs }}>{error}</Text> : null}
    </View>
  );
});

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function StatusBadge({ status }: { status?: string }) {
  const style =
    status === "Completed"
      ? { color: C.blue, backgroundColor: C.blueSoft }
      : status === "On Hold"
        ? { color: C.warning, backgroundColor: C.orangeSoft }
        : status === "Pending"
          ? { color: C.muted, backgroundColor: C.navySoft }
          : status === "In Progress"
            ? { color: C.blue, backgroundColor: C.blueSoft }
            : { color: C.green, backgroundColor: C.greenSoft };
  return (
    <View style={{ borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 6, backgroundColor: style.backgroundColor }}>
      <Text style={{ color: style.color, fontSize: 11, fontWeight: "700" }}>
        {status || "Active"}
      </Text>
    </View>
  );
}

export function StatCard({
  label,
  value,
  icon,
  style,
}: {
  label: string;
  value: string;
  icon?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Card style={[{ flex: 1, minWidth: 140, padding: spacing.md }, style]}>
      <View style={s.spread}>
        <Text style={{ color: C.muted, fontSize: typography.caption, fontWeight: "600" }}>{label}</Text>
        {icon ? <Text style={{ color: C.accent, fontSize: 16 }}>{icon}</Text> : null}
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: C.primary, fontSize: 20, fontWeight: "800", marginTop: spacing.sm }}>
        {value}
      </Text>
    </Card>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const percent = Math.max(0, Math.min(100, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={s.progressTrack}
    >
      <View style={[s.progressFill, { width: `${percent}%` }]} />
    </View>
  );
}

export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
  icon = "▧",
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: string;
}) {
  return (
    <Card style={{ alignItems: "center", paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl }}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: radius.pill,
          backgroundColor: C.navySoft,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: spacing.md,
        }}
      >
        <Text style={{ color: C.primary, fontSize: 28 }}>{icon}</Text>
      </View>
      <Text style={{ color: C.primary, fontSize: 17, fontWeight: "700", textAlign: "center" }}>
        {title}
      </Text>
      <Text style={[s.muted, { textAlign: "center", marginTop: spacing.sm, marginBottom: spacing.lg }]}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} style={{ minWidth: 190 }} />
      ) : null}
    </Card>
  );
}

export function ScreenHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <View style={[s.header, { alignItems: "flex-start" }]}>
      <View style={{ flex: 1, marginRight: spacing.md }}>
        {eyebrow ? <Text style={s.eyebrow}>{eyebrow}</Text> : null}
        <Text style={[s.heading, { marginTop: eyebrow ? spacing.xs : 0 }]}>{title}</Text>
        {subtitle ? <Text style={s.subheading}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function Avatar({
  initials,
  size = 44,
  onPress,
}: {
  initials: string;
  size?: number;
  onPress?: () => void;
}) {
  const content = (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.pill,
        backgroundColor: C.accent,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: C.white, fontSize: size * 0.36, fontWeight: "800" }}>{initials}</Text>
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open profile"
      onPress={onPress}
      style={({ pressed }) => [pressed && { opacity: 0.78 }]}
    >
      {content}
    </Pressable>
  ) : content;
}

export function LoadingScreen({ message }: { message: string }) {
  return (
    <View style={[s.safe, { alignItems: "center", justifyContent: "center" }]}>
      <ActivityIndicator color={C.accent} size="large" />
      <Text style={[s.muted, { marginTop: spacing.md }]}>{message}</Text>
    </View>
  );
}
