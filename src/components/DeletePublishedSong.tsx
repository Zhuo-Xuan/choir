"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/components/SessionProvider";

export function DeletePublishedSong({ songId }: { songId: string }) {
  const router = useRouter();
  const { profile } = useSession();
  const [canDelete, setCanDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) {
      setCanDelete(false);
      return;
    }
    let cancelled = false;
    void fetch(`/api/songs/${songId}`, { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { canDelete?: boolean }) => {
        if (!cancelled) {
          setCanDelete(Boolean(data.canDelete));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [profile, songId]);

  async function remove() {
    if (!window.confirm("Delete this published score from the library? This cannot be undone.")) {
      return;
    }
    setError(null);
    const response = await fetch(`/api/songs/${songId}`, { method: "DELETE" });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error || "Could not delete this published score.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  if (!canDelete) {
    return null;
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => void remove()}
        className="inline-flex h-10 items-center rounded-xl border border-line px-3 text-sm font-semibold"
      >
        Delete published score
      </button>
      {error ? <p className="mt-2 text-sm text-muted">{error}</p> : null}
    </div>
  );
}
