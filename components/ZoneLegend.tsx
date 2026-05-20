"use client";

import { useMemo } from "react";
import {
  RIJEKA_GUP_ZONES,
  ZONE_GROUPS,
  type Zone,
  type ZoneGroup,
} from "@/data/zones";

type Props = {
  selectedCode: string | null;
  onSelect: (code: string | null) => void;
};

export default function ZoneLegend({ selectedCode, onSelect }: Props) {
  const byGroup = useMemo(() => {
    const map = new Map<ZoneGroup, Zone[]>();
    for (const z of RIJEKA_GUP_ZONES) {
      const arr = map.get(z.group) ?? [];
      arr.push(z);
      map.set(z.group, arr);
    }
    return map;
  }, []);

  return (
    <div className="rounded-xl border-2 border-sand-200 bg-white px-4 py-3 h-full flex flex-col min-h-0">
      <div className="flex items-center justify-between mb-2.5 shrink-0">
        <span className="text-[11px] uppercase tracking-wider text-navy-400 font-semibold">
          Zone — odaberi
        </span>
        {selectedCode && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="text-[11px] text-navy-400 hover:text-coral-500 transition-colors"
          >
            očisti
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2 flex-1 min-h-0 overflow-y-auto">
        {ZONE_GROUPS.map((group) => {
          const zones = byGroup.get(group.id);
          if (!zones?.length) return null;
          return (
            <div key={group.id} className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-navy-300 w-20 shrink-0">
                {group.label}
              </span>
              <div className="flex flex-wrap gap-1">
                {zones.map((z) => {
                  const active = z.code === selectedCode;
                  return (
                    <button
                      key={z.code}
                      type="button"
                      onClick={() => onSelect(active ? null : z.code)}
                      title={`${z.code} — ${z.name}. ${z.description}`}
                      className={[
                        "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold transition-all",
                        active
                          ? "border-navy-700 bg-navy-50 text-navy-900 shadow-sm"
                          : "border-sand-200 bg-white text-navy-700 hover:border-navy-300 hover:bg-sand-50",
                      ].join(" ")}
                    >
                      <span
                        className="inline-block w-3 h-3 rounded-sm border border-black/10"
                        style={{ background: z.color }}
                        aria-hidden
                      />
                      <span className="tabular-nums">{z.code}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
