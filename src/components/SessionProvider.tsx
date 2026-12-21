"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { AccountProfile } from "@/types/library";

type SessionState = {
  profile: AccountProfile | null;
  storage: "local" | "supabase";
  loading: boolean;
  refresh: () => Promise<void>;
};

const SessionContext = createContext<SessionState>({
  profile: null,
  storage: "local",
  loading: true,
  refresh: async () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [storage, setStorage] = useState<"local" | "supabase">("local");
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const response = await fetch("/api/auth/session");
    const data = (await response.json()) as {
      profile: AccountProfile | null;
      storage: "local" | "supabase";
    };
    setProfile(data.profile);
    setStorage(data.storage);
    setLoading(false);
  }

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth/session")
      .then((response) => response.json())
      .then((data: { profile: AccountProfile | null; storage: "local" | "supabase" }) => {
        if (cancelled) {
          return;
        }
        setProfile(data.profile);
        setStorage(data.storage);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SessionContext.Provider value={{ profile, storage, loading, refresh }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  return useContext(SessionContext);
}
