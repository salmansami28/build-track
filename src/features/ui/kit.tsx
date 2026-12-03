export { Button, LoadingScreen, ProgressBar } from "@/components/ui";
export { default as Screen } from "@/components/KeyboardAwareScreen";

export function formatMoney(value: number) {
  return `Rs. ${Math.round(value || 0).toLocaleString("en-PK")}`;
}

export function getErrorMessage(error: unknown) {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String(error.code);
    const messages: Record<string, string> = {
      "auth/email-already-in-use": "An account with this email already exists.",
      "auth/invalid-credential": "That email and password combination did not match.",
      "auth/invalid-email": "Enter a valid email address.",
      "auth/network-request-failed": "Check your internet connection and try again.",
      "auth/weak-password": "Choose a password with at least 6 characters.",
      "permission-denied": "You do not have permission to access this data.",
    };
    if (messages[code]) return messages[code];
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}
