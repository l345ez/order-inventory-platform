import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  demoLogin,
  fetchCurrentUser,
  loginAccount,
  registerAccount,
} from "../api/auth";
import { getStoredToken, setStoredToken } from "../api/client";
import type { User, UserRole } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  switchingRole: boolean;
  signIn: (identifier: string, password: string) => Promise<User>;
  signUp: (username: string, email: string, password: string) => Promise<User>;
  switchDemoRole: (role: UserRole) => Promise<User>;
  applySession: (token: string, nextUser: User) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [switchingRole, setSwitchingRole] = useState(false);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const token = getStoredToken();
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const res = await fetchCurrentUser();
        if (active) setUser(res.user);
      } catch {
        setStoredToken(null);
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const applySession = useCallback((token: string, nextUser: User) => {
    setStoredToken(token);
    setUser(nextUser);
  }, []);

  const signIn = useCallback(async (identifier: string, password: string): Promise<User> => {
    const res = await loginAccount({ identifier, password });
    setStoredToken(res.access_token);
    setUser(res.user);
    return res.user;
  }, []);

  const signUp = useCallback(
    async (username: string, email: string, password: string): Promise<User> => {
      const res = await registerAccount({ username, email, password });
      setStoredToken(res.access_token);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const switchDemoRole = useCallback(async (role: UserRole): Promise<User> => {
    setSwitchingRole(true);
    try {
      const res = await demoLogin(role);
      setStoredToken(res.access_token);
      setUser(res.user);
      return res.user;
    } finally {
      setSwitchingRole(false);
    }
  }, []);

  const signOut = useCallback(() => {
    setStoredToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        switchingRole,
        signIn,
        signUp,
        switchDemoRole,
        applySession,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
