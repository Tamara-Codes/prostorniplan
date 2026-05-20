"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { lastParcelHref } from "./MaricaNavLink";

type Item = {
  href: string;
  label: string;
  icon: (p: { active: boolean }) => React.ReactNode;
  /** Highlight when the pathname starts with one of these. */
  matchPrefix: string[];
};

export default function BottomNav() {
  const pathname = usePathname();
  const [maricaHref, setMaricaHref] = useState("/");

  // Resolve Marica's link to the last parcel the user visited, if any.
  useEffect(() => {
    setMaricaHref(lastParcelHref());
  }, [pathname]);

  const items: Item[] = [
    { href: "/", label: "Pretraga", icon: SearchIcon, matchPrefix: ["/"] },
    {
      href: maricaHref,
      label: "Marica",
      icon: MaricaIcon,
      matchPrefix: ["/parcela"],
    },
    {
      href: "/dokumenti",
      label: "Dokumenti",
      icon: DocsIcon,
      matchPrefix: ["/dokumenti"],
    },
  ];

  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-sand-200/80"
      style={{ paddingBottom: "var(--safe-bottom)" }}
    >
      <ul className="grid grid-cols-3 max-w-content mx-auto">
        {items.map(({ href, label, icon: Icon, matchPrefix }) => {
          const active = matchPrefix.some((prefix) =>
            prefix === "/" ? pathname === "/" : pathname.startsWith(prefix)
          );
          return (
            <li key={label}>
              <Link
                href={href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold tracking-wide",
                  active ? "text-coral-500" : "text-navy-400"
                )}
                suppressHydrationWarning
              >
                <Icon active={active} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SearchIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2.4 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function MaricaIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2.4 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}

function DocsIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2.4 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6" />
      <path d="M9 17h6" />
    </svg>
  );
}
