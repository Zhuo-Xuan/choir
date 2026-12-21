"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Menu, Music2, UserRound, X } from "lucide-react";
import { useSession } from "@/components/SessionProvider";

const links = [
  { href: "/", label: "Home" },
  { href: "/search", label: "Library" },
  { href: "/upload", label: "Upload" },
  { href: "/past-scores", label: "Past scores" },
];

function isCurrent(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Navbar() {
  const pathname = usePathname();
  const { profile } = useSession();
  const [openOnPath, setOpenOnPath] = useState<string | null>(null);
  const menuOpen = openOnPath === pathname;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
      <ContainerBar>
        <div className="flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 rounded-xl">
            <span className="grid size-9 place-items-center rounded-xl bg-pine text-white">
              <Music2 className="size-5" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight">Choir Studio</span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isCurrent(pathname, link.href) ? "page" : undefined}
                className={`rounded-xl px-3 py-2 text-sm font-semibold ${
                  isCurrent(pathname, link.href) ? "bg-foam text-pine-deep" : "text-ink hover:bg-card"
                }`}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/profile"
              className="ml-2 inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-semibold hover:border-pine"
            >
              <UserRound className="size-4" aria-hidden="true" />
              {profile ? profile.username : "Account"}
            </Link>
          </nav>

          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-xl border border-line bg-card lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setOpenOnPath(menuOpen ? null : pathname)}
          >
            {menuOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
            <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
          </button>
        </div>

        {menuOpen ? (
          <nav id="mobile-menu" className="flex flex-col gap-1 pb-4 lg:hidden" aria-label="Main">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isCurrent(pathname, link.href) ? "page" : undefined}
                onClick={() => setOpenOnPath(null)}
                className={`rounded-xl px-3 py-3 text-sm font-semibold ${
                  isCurrent(pathname, link.href) ? "bg-foam text-pine-deep" : "text-ink"
                }`}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/profile"
              onClick={() => setOpenOnPath(null)}
              className="inline-flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold"
            >
              <UserRound className="size-4" aria-hidden="true" />
              {profile ? profile.username : "Account"}
            </Link>
          </nav>
        ) : null}
      </ContainerBar>
    </header>
  );
}

function ContainerBar({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">{children}</div>;
}
