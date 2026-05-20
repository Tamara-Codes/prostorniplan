"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { KO_LIST } from "@/data/ko";

type Props = {
  currentKoId: string;
};

export default function ParcelSwitcher({ currentKoId }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [ko, setKo] = useState(currentKoId);
  const [broj, setBroj] = useState("");
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const brojRef = useRef<HTMLInputElement>(null);

  // Compute popover position from the trigger's bounding rect. Re-runs on
  // open and on window resize so it stays anchored if the page reflows.
  useEffect(() => {
    if (!open) return;
    function updatePos() {
      const r = triggerRef.current?.getBoundingClientRect();
      if (!r) return;
      setPos({ top: r.bottom + 8, left: r.left });
    }
    updatePos();
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [open]);

  // Close on outside click or Esc.
  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    brojRef.current?.focus();
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = broj.trim();
    if (!ko || !trimmed) return;
    const params = new URLSearchParams({ ko, broj: trimmed });
    setOpen(false);
    setBroj("");
    router.push(`/parcela?${params.toString()}`);
  }

  const groups = KO_LIST.reduce<Record<string, typeof KO_LIST>>((acc, k) => {
    (acc[k.grad] ||= []).push(k);
    return acc;
  }, {});

  const popover =
    open && pos
      ? createPortal(
          <div
            ref={popoverRef}
            style={{ position: "fixed", top: pos.top, left: pos.left }}
            className="z-[1000] w-[320px] rounded-lg bg-white border-2 border-sand-200 shadow-lg p-3"
          >
            <form onSubmit={onSubmit} className="flex flex-col gap-2">
              <label className="block">
                <span className="text-[11px] uppercase tracking-wider text-navy-400 font-semibold">
                  Katastarska općina
                </span>
                <select
                  value={ko}
                  onChange={(e) => setKo(e.target.value)}
                  className="mt-1 w-full h-10 px-2 rounded-md border border-sand-200 bg-white text-sm text-navy-900 focus:border-coral-400 focus:outline-none"
                  required
                  suppressHydrationWarning
                >
                  <option value="" disabled>
                    Odaberi k.o.
                  </option>
                  {Object.entries(groups).map(([grad, list]) => (
                    <optgroup key={grad} label={grad}>
                      {list.map((k) => (
                        <option key={k.id} value={k.id}>
                          k.o. {k.naziv}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] uppercase tracking-wider text-navy-400 font-semibold">
                  Broj čestice
                </span>
                <input
                  ref={brojRef}
                  type="text"
                  inputMode="text"
                  value={broj}
                  onChange={(e) => setBroj(e.target.value)}
                  placeholder="npr. 1234/5"
                  className="mt-1 w-full h-10 px-2 rounded-md border border-sand-200 bg-white text-sm text-navy-900 focus:border-coral-400 focus:outline-none"
                  required
                  suppressHydrationWarning
                />
              </label>

              <button
                type="submit"
                disabled={!ko || !broj.trim()}
                className="mt-1 inline-flex items-center justify-center gap-1.5 h-10 rounded-md bg-coral-500 hover:bg-coral-600 disabled:bg-sand-300 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors"
                suppressHydrationWarning
              >
                Otvori parcelu
                <span aria-hidden>→</span>
              </button>
            </form>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-600 hover:text-coral-500 transition-colors shrink-0"
        title="Otvori novu parcelu"
      >
        <span aria-hidden className="text-base leading-none">+</span>
        nova parcela
      </button>
      {popover}
    </>
  );
}
