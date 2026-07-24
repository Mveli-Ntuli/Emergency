import { useEffect, useState, useCallback } from "react";

export type AvaCategory = "hotel" | "restaurant" | "landlord";

export type AvaUser = {
  category: AvaCategory;
  fullName: string;
  email: string;
  reference: string;
  // Hotel specifics
  brand?: string;
  branch?: string;
  // Landlord specifics
  complex?: string;
  unit?: string;
  // Restaurant specifics
  tableRef?: string;
  loggedInAt: number;
};

const KEY = "ava.session.v2";
const LEGACY_KEY = "ava.session.v1";

export function useAvaAuth() {
  const [user, setUser] = useState<AvaUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AvaUser;
        if (parsed && parsed.category) setUser(parsed);
      } else {
        // Silent upgrade from v1 (assume hotel; user can sign out).
        const legacy = localStorage.getItem(LEGACY_KEY);
        if (legacy) {
          const p = JSON.parse(legacy);
          const upgraded: AvaUser = {
            category: "hotel",
            fullName: p.fullName ?? "",
            email: p.email ?? "",
            reference: p.reference ?? "",
            loggedInAt: p.loggedInAt ?? Date.now(),
          };
          setUser(upgraded);
        }
      }
    } catch {}
    setReady(true);
  }, []);

  const signIn = useCallback((u: Omit<AvaUser, "loggedInAt">) => {
    const full: AvaUser = { ...u, loggedInAt: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(full));
    setUser(full);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(KEY);
    localStorage.removeItem(LEGACY_KEY);
    setUser(null);
  }, []);

  return { user, ready, signIn, signOut };
}
