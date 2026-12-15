"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onIdTokenChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { saveAuthCookie, clearAuthCookie, hasAuthCookie } from "@/lib/authCookie";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextValue>({ user: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]     = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fires on sign-in, sign-out and each hourly token refresh. Re-saving
    // keeps the backup cookie current and renews its expiry.
    return onIdTokenChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
      if (u) saveAuthCookie(u);
      else if (hasAuthCookie()) clearAuthCookie();
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
