"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { Feature, Polygon } from "geojson";
import type { Ko } from "@/data/ko";
import type { ParcelProperties } from "@/lib/parcel";
import { centroidOf, DEFAULT_CENTER } from "@/lib/parcel";
import { findZone } from "@/data/zones";
import { GUP_LAYERS, type GupLayerId, type GupLayerState } from "@/lib/map-layers";
import Chat from "./Chat";
import ZoneLegend from "./ZoneLegend";
import ParcelSwitcher from "./ParcelSwitcher";
import { LAST_PARCEL_KEY } from "./MaricaNavLink";

const ParcelMap = dynamic(() => import("./ParcelMap"), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

type ParcelFeature = Feature<Polygon, ParcelProperties>;

export type ApplicablePlanInfo = {
  id: string;
  kratko: string;
  vrsta: "GUP" | "UPU" | "PPUG" | "PPUO" | "DPU";
  specificity: number;
};

type Props = {
  ko: Ko;
  broj: string;
};

type FetchState =
  | { status: "loading" }
  | { status: "ok"; feature: ParcelFeature; plans: ApplicablePlanInfo[] }
  | { status: "error"; message: string };

export default function Workspace({ ko, broj }: Props) {
  const [state, setState] = useState<FetchState>({ status: "loading" });
  const [layers, setLayers] = useState<Record<GupLayerId, GupLayerState>>(
    () =>
      Object.fromEntries(
        GUP_LAYERS.map((l) => [
          l.id,
          { visible: l.defaultVisible, opacity: l.defaultOpacity },
        ])
      ) as Record<GupLayerId, GupLayerState>
  );
  const updateLayer = (id: GupLayerId, patch: Partial<GupLayerState>) =>
    setLayers((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [mapCollapsed, setMapCollapsed] = useState(false);
  // On mobile the map and chat can't fit side-by-side, so they're tabs.
  // On desktop the tab control is hidden and both render together.
  const [mobileTab, setMobileTab] = useState<"map" | "chat">("map");
  const zone = selectedZone ? findZone(selectedZone) ?? null : null;

  // Picking a zone is usually the prelude to asking a question, so on
  // mobile we surface the assistant straight away. On desktop the chat
  // is already visible — setting the tab is a no-op there.
  const handleSelectZone = (code: string | null) => {
    setSelectedZone(code);
    if (code) setMobileTab("chat");
  };

  // Remember the last parcel the user looked at so the "Marica" nav tab
  // can resume it. Best-effort — storage might be full or blocked.
  useEffect(() => {
    try {
      localStorage.setItem(
        LAST_PARCEL_KEY,
        JSON.stringify({ ko: ko.id, broj })
      );
    } catch {
      /* ignore */
    }
  }, [ko.id, broj]);

  // Reset per-parcel state when switching parcels. The user's chosen zone
  // and zone-aware chat history don't carry over — a different parcel has
  // a different zone, different applicable plans, different rules.
  useEffect(() => {
    setSelectedZone(null);
    setMobileTab("map");
  }, [ko.id, broj]);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });

    const params = new URLSearchParams({ ko: ko.id, broj });
    fetch(`/api/parcel?${params.toString()}`)
      .then(async (r) => {
        const data = (await r.json()) as {
          feature: ParcelFeature | null;
          plans?: ApplicablePlanInfo[];
          error?: string;
        };
        if (cancelled) return;
        if (data.feature) {
          setState({
            status: "ok",
            feature: data.feature,
            plans: data.plans ?? [],
          });
        } else {
          setState({
            status: "error",
            message: data.error || "Parcela nije pronađena.",
          });
        }
      })
      .catch(() => {
        if (cancelled) return;
        setState({
          status: "error",
          message: "Greška kod dohvaćanja parcele. Provjeri vezu i pokušaj ponovno.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [ko.id, broj]);

  const parcel = state.status === "ok" ? state.feature : null;
  const applicablePlans = state.status === "ok" ? state.plans : [];
  const center = parcel ? centroidOf(parcel) : DEFAULT_CENTER;
  const areaText = parcel ? formatArea(parcel.properties.area) : null;
  const errorMessage = state.status === "error" ? state.message : undefined;

  return (
    <div className="max-w-content w-full mx-auto px-4 sm:px-5 lg:px-8 py-3 lg:py-4 flex flex-col gap-3 flex-1 min-h-0 overflow-hidden">
      {/* Compact one-line parcel header */}
      <div className="flex items-center gap-3 flex-wrap">
        <ParcelSwitcher currentKoId={ko.id} />
        <span className="text-navy-300" aria-hidden>·</span>
        <h1 className="font-display font-bold text-navy-900 text-lg sm:text-xl tracking-tight shrink-0">
          {broj}
        </h1>
        <span className="text-navy-700 font-medium text-sm">
          k.o. {ko.naziv}
        </span>
        <span className="text-navy-400" aria-hidden>·</span>
        <span className="text-navy-500 text-sm">{ko.grad}</span>
        {state.status === "loading" ? (
          <span className="inline-flex items-center gap-1.5 text-navy-400 text-xs">
            <Pulse /> učitavam površinu…
          </span>
        ) : areaText ? (
          <span className="text-navy-700 font-medium text-sm">{areaText}</span>
        ) : null}
        {zone && (
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 lg:px-2 lg:py-0.5 rounded-md border border-coral-200 lg:border-sand-200 bg-coral-50 lg:bg-white text-sm lg:text-xs font-semibold text-navy-800"
            title={zone.description}
          >
            <span
              className="inline-block w-3 h-3 lg:w-2.5 lg:h-2.5 rounded-sm border border-black/10"
              style={{ background: zone.color }}
              aria-hidden
            />
            {zone.code} · {zone.name}
            <button
              type="button"
              onClick={() => setSelectedZone(null)}
              className="ml-1 text-navy-400 hover:text-coral-500"
              aria-label="Očisti zonu"
            >
              ×
            </button>
          </span>
        )}
        {/* Plan chips are noisy on a phone; the chat citations name the
            relevant plan anyway, so they're desktop-only. */}
        <span className="hidden lg:contents">
          <PlanChips plans={applicablePlans} loading={state.status === "loading"} />
        </span>
        <button
          type="button"
          onClick={() => setMapCollapsed((v) => !v)}
          className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-navy-600 hover:text-coral-500 transition-colors shrink-0"
          aria-pressed={mapCollapsed}
          title={mapCollapsed ? "Prikaži mapu" : "Sakrij mapu"}
        >
          <span aria-hidden className="text-base leading-none">
            {mapCollapsed ? "▸" : "◂"}
          </span>
          {mapCollapsed ? "Prikaži mapu" : "Sakrij mapu"}
        </button>
      </div>

      {errorMessage && (
        <div className="rounded-lg bg-coral-50 border border-coral-200 text-coral-700 px-3 py-2 text-sm">
          {errorMessage}
        </div>
      )}

      {/* Mobile-only tab toggle. On desktop both panels render side-by-side
          so this control would be redundant. */}
      <div
        className="lg:hidden flex items-stretch gap-1 p-1 rounded-lg bg-sand-100 border border-sand-200 shrink-0"
        role="tablist"
        aria-label="Mapa ili Marica"
      >
        <TabButton
          active={mobileTab === "map"}
          onClick={() => setMobileTab("map")}
        >
          Mapa i zone
        </TabButton>
        <TabButton
          active={mobileTab === "chat"}
          onClick={() => setMobileTab("chat")}
        >
          <span className="inline-flex items-center gap-1.5">
            Marica
            {selectedZone && mobileTab === "map" && (
              <span
                className="inline-flex w-2 h-2 rounded-full bg-coral-500"
                aria-label="Zona odabrana"
              />
            )}
          </span>
        </TabButton>
      </div>

      {/* Map + chat grid fills remaining viewport height. Each column is
          bounded by the grid row so contents that grow (chat messages,
          legend) scroll internally rather than pushing the page. On mobile
          only the active tab's column is rendered. */}
      <div
        className={`grid grid-cols-1 ${
          mapCollapsed ? "" : "lg:grid-cols-[3fr_2fr]"
        } gap-3 lg:gap-4 flex-1 min-h-0 lg:grid-rows-[1fr]`}
      >
        {!mapCollapsed && (
          <div
            className={`${
              mobileTab === "map" ? "flex" : "hidden lg:flex"
            } flex-col gap-3 min-h-0 overflow-hidden`}
            role="tabpanel"
            aria-label="Mapa i zone"
          >
            <div className="relative rounded-xl overflow-hidden border-2 border-sand-200 bg-sand-100 flex-1 min-h-[280px] lg:min-h-[360px]">
              <ParcelMap
                parcel={parcel}
                center={center}
                layers={layers}
              />
              {state.status === "loading" && <MapLoadingBadge />}
              <LayersOverlay layers={layers} onChange={updateLayer} />
            </div>
            <div className="h-[200px] lg:h-[160px] shrink-0">
              <ZoneLegend
                selectedCode={selectedZone}
                onSelect={handleSelectZone}
              />
            </div>
          </div>
        )}

        <div
          className={`${
            mobileTab === "chat" ? "block" : "hidden lg:block"
          } min-h-0 overflow-hidden`}
          role="tabpanel"
          aria-label="Marica"
        >
          <Chat key={`${ko.id}:${broj}`} ko={ko} broj={broj} zone={selectedZone} />
        </div>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      role="tab"
      aria-selected={active}
      className={`flex-1 px-3 py-2 rounded-md text-sm font-semibold tracking-tight transition-colors ${
        active
          ? "bg-white text-navy-900 shadow-sm"
          : "text-navy-500 hover:text-navy-700"
      }`}
    >
      {children}
    </button>
  );
}

function formatArea(area: number | null): string | null {
  if (area == null) return null;
  return `${area.toLocaleString("hr-HR", { maximumFractionDigits: 0 })} m²`;
}

function Pulse() {
  return (
    <span className="inline-block w-1.5 h-1.5 rounded-full bg-coral-400 animate-pulse" />
  );
}

function MapSkeleton() {
  return (
    <div className="h-full w-full bg-sand-100 flex items-center justify-center">
      <span className="text-navy-400 text-sm">Učitavam mapu…</span>
    </div>
  );
}

function MapLoadingBadge() {
  return (
    <div className="absolute top-3 left-3 z-[400] rounded-md bg-white/95 backdrop-blur border border-sand-200 px-3 py-1.5 shadow-sm flex items-center gap-2 text-xs text-navy-600 font-medium">
      <Pulse />
      Tražim parcelu u katastru…
    </div>
  );
}

const PLAN_TYPE_STYLE: Record<
  ApplicablePlanInfo["vrsta"],
  { bg: string; border: string; text: string; dot: string }
> = {
  // Matches the convention in components/PlanCard.tsx and EventCard.tsx.
  GUP:  { bg: "bg-navy-50",    border: "border-navy-100",    text: "text-navy-700",    dot: "bg-navy-400" },
  UPU:  { bg: "bg-blue-50",    border: "border-blue-100",    text: "text-blue-700",    dot: "bg-blue-400" },
  DPU:  { bg: "bg-purple-50",  border: "border-purple-100",  text: "text-purple-700",  dot: "bg-purple-400" },
  PPUG: { bg: "bg-coral-50",   border: "border-coral-100",   text: "text-coral-700",   dot: "bg-coral-400" },
  PPUO: { bg: "bg-coral-50",   border: "border-coral-100",   text: "text-coral-700",   dot: "bg-coral-400" },
};

function PlanChips({
  plans,
  loading,
}: {
  plans: ApplicablePlanInfo[];
  loading: boolean;
}) {
  if (loading) {
    return (
      <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-navy-400">
        <Pulse /> tražim planove…
      </span>
    );
  }
  if (plans.length === 0) {
    return (
      <span className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sand-100 border border-sand-200 text-navy-500 text-xs font-medium">
        nema učitanog plana
      </span>
    );
  }
  // plans arrives ordered most-specific first; the first one is the
  // authoritative plan for this parcel and gets a "mjerodavan" star.
  return (
    <div className="ml-auto inline-flex flex-wrap items-center gap-1.5">
      {plans.map((p, i) => {
        const style = PLAN_TYPE_STYLE[p.vrsta];
        const isPrimary = i === 0 && plans.length > 1;
        return (
          <span
            key={p.id}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold tracking-tight ${style.bg} ${style.border} ${style.text}`}
            title={
              isPrimary
                ? `${p.kratko} — mjerodavni plan za ovu parcelu (najspecifičniji)`
                : p.kratko
            }
          >
            <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden />
            {p.kratko}
            {isPrimary && (
              <span className="ml-0.5 text-[0.65rem] leading-none" aria-hidden>
                ★
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

function LayersOverlay({
  layers,
  onChange,
}: {
  layers: Record<GupLayerId, GupLayerState>;
  onChange: (id: GupLayerId, patch: Partial<GupLayerState>) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="absolute top-3 right-3 z-[400]">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-md bg-white/95 backdrop-blur border border-sand-200 px-3 py-1.5 shadow-sm text-xs font-semibold text-navy-700 hover:text-navy-900 transition-colors"
        >
          Slojevi
        </button>
      ) : (
        <div className="w-64 rounded-md bg-white/95 backdrop-blur border border-sand-200 shadow-md p-3 text-sm text-navy-700">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] uppercase tracking-wider text-navy-400 font-semibold">
              Slojevi
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-navy-300 hover:text-navy-700 text-lg leading-none"
              aria-label="Zatvori"
            >
              ×
            </button>
          </div>
          <div className="flex flex-col gap-3">
            {GUP_LAYERS.filter((def) => def.rasterIds.length > 0).map((def) => {
              const st = layers[def.id];
              return (
                <div key={def.id}>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={st.visible}
                      onChange={() => onChange(def.id, { visible: !st.visible })}
                      className="mt-1 rounded accent-coral-500"
                    />
                    <span className="leading-tight">
                      <span className="block">{def.label}</span>
                      <span className="block text-[11px] text-navy-400">
                        {def.hint}
                      </span>
                    </span>
                  </label>
                  {st.visible && (
                    <div className="mt-1.5 pl-6 flex items-center gap-2 text-xs text-navy-500">
                      <span>prozirnost</span>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={st.opacity}
                        onChange={(e) =>
                          onChange(def.id, { opacity: parseFloat(e.target.value) })
                        }
                        className="flex-1 accent-coral-500"
                        aria-label={`Prozirnost: ${def.label}`}
                      />
                      <span className="w-8 text-right tabular-nums">
                        {Math.round(st.opacity * 100)}%
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
