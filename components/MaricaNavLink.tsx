"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export const LAST_PARCEL_KEY = "marica:lastParcel";

type LastParcel = { ko: string; broj: string };

export function readLastParcel(): LastParcel | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LAST_PARCEL_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<LastParcel>;
    if (p?.ko && p?.broj) return { ko: p.ko, broj: p.broj };
  } catch {
    /* ignore corrupt storage */
  }
  return null;
}

export function lastParcelHref(): string {
  const p = readLastParcel();
  if (!p) return "/";
  const params = new URLSearchParams({ ko: p.ko, broj: p.broj });
  return `/parcela?${params.toString()}`;
}

type Props = {
  className?: string;
  children?: React.ReactNode;
};

/**
 * Renders a link that resumes the last visited parcel chat. Falls back to
 * "/" if the user hasn't opened a parcel yet. Resolved client-side from
 * localStorage to avoid an SSR/CSR mismatch.
 */
export default function MaricaNavLink({ className, children }: Props) {
  const pathname = usePathname();
  const [href, setHref] = useState("/");
  // Header lives in the root layout and does not unmount between pages, so
  // we re-read localStorage on every route change. Otherwise the link would
  // stay stuck at whatever was in storage on first render.
  useEffect(() => {
    setHref(lastParcelHref());
  }, [pathname]);
  return (
    <Link href={href} className={className} suppressHydrationWarning>
      {children}
    </Link>
  );
}
