"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { AccountProfile } from "@/types/library";

type SessionState = {
  profile: AccountProfile | null;
  storage: "local" | "supabase";
  loading: boolean;
  refresh: () => Promise<AccountProfile | null>;
};

const SessionContext = createContext<SessionState>({
  profile: null,
  storage: "local",
  loading: true,
  refresh: async () => null,
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [storage, setStorage] = useState<"local" | "supabase">("local");
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/auth/session", { cache: "no-store" });
    const data = (await response.json()) as {
      profile: AccountProfile | null;
      storage: "local" | "supabase";
    };
    setProfile(data.profile);
    setStorage(data.storage);
    setLoading(false);
    return data.profile;
  }, []);

  useEffect(() => {
    void refresh();
  }, [pathname, refresh]);

  return (
    <SessionContext.Provider value={{ profile, storage, loading, refresh }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  return useContext(SessionContext);
}
