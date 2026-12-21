"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "@/components/SessionProvider";
import type { PracticeSession } from "@/types/library";

export function RecentPractice() {
  const pathname = usePathname();
  const { profile, loading } = useSession();
  const [sessions, setSessions] = useState<PracticeSession[]>([]);

  useEffect(() => {
    if (!profile) {
      return;
    }
    let cancelled = false;
    void fetch("/api/practice", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { sessions?: PracticeSession[] }) => {
        if (!cancelled) {
          setSessions(data.sessions ?? []);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [pathname, profile]);

  if (loading) {
    return <p className="mt-3 text-sm text-muted">Checking recent practice…</p>;
  }
  if (!profile) {
    return (
      <p className="mt-3 text-sm leading-6 text-muted">
        Sign in to save practice history. Songs you practice will appear here.
      </p>
    );
  }
  if (sessions.length === 0) {
    return <p className="mt-3 text-sm leading-6 text-muted">No practice has been saved yet.</p>;
  }

  return (
    <ul className="mt-3 grid gap-2">
      {sessions.map((session) => {
        const href = session.userScoreId
          ? `/practice/score/${session.userScoreId}?part=${encodeURIComponent(session.vocalPartId ?? "")}`
          : `/practice/${session.songId}?part=${encodeURIComponent(session.vocalPartId ?? "")}`;
        return (
          <li key={session.id}>
            <Link href={href} className="block rounded-xl bg-paper px-3 py-2 hover:bg-foam">
              <span className="font-semibold">{session.songTitle}</span>
              <span className="text-sm text-muted"> · {session.partName}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
