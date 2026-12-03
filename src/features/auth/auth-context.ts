import { createContext, useContext } from "react";
import type { User } from "firebase/auth";

export type AccountProfile = {
  role: string;
  status: string;
};

type AuthContextValue = {
  user: User | null;
  profile: AccountProfile | null;
  isApproved: boolean;
  canManageProjects: boolean;
  refreshUser: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthContext.");
  return context;
}
