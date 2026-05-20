import "server-only";

import { promises as fs } from "fs";
import path from "path";
import type { Feature, Polygon } from "geojson";
import { KO_LIST, type Ko } from "@/data/ko";
import type { ParcelProperties } from "@/lib/parcel";

const WFS_URL = "https://api.uredjenazemlja.hr/services/inspire/cp/wfs";

export type ParcelLookupResult = {
  feature: Feature<Polygon, ParcelProperties> | null;
  ko: Ko | null;
  error?: string;
};

type CachedParcel = {
  geometry: Polygon;
  area: number | null;
  label: string;
};

type CachedKo = Record<string, CachedParcel>;

// Lazy per-KO cache. Each KO's parcels (~5-13k features) are loaded once
// on first lookup, then kept in memory. Promise-based so concurrent
// requests share a single load.
const koCache = new Map<string, Promise<CachedKo | null>>();

function loadKoFile(mbko: string): Promise<CachedKo | null> {
  const existing = koCache.get(mbko);
  if (existing) return existing;
  const filePath = path.join(process.cwd(), "data", "cached-parcels", `${mbko}.json`);
  const promise = fs
    .readFile(filePath, "utf8")
    .then((s) => JSON.parse(s) as CachedKo)
    .catch(() => null);
  koCache.set(mbko, promise);
  return promise;
}

/**
 * Look up a cadastral parcel by KO slug + parcel number.
 *
 * Strategy: local cache first (imported from DGU's INSPIRE Atom ZIPs via
 * scripts/import-cadastre.py — 34K Rijeka parcels covered). Falls back to
 * the slow public WFS only for parcels added since the last import or for
 * KOs we haven't imported yet.
 */
export async function fetchParcel(
  koId: string,
  broj: string
): Promise<ParcelLookupResult> {
  const ko = KO_LIST.find((k) => k.id === koId);
  if (!ko) {
    return {
      feature: null,
      ko: null,
      error: "Nepoznata katastarska općina.",
    };
  }

  const trimmedBroj = broj.trim();
  const reference = `${ko.mbko}-${trimmedBroj}`;

  // Local cache hit — instant
  const cachedKo = await loadKoFile(ko.mbko);
  const cached = cachedKo?.[reference];
  if (cached) {
    return {
      ko,
      feature: {
        type: "Feature",
        geometry: cached.geometry,
        properties: {
          ko: ko.naziv,
          broj: trimmedBroj,
          area: cached.area,
          reference,
        },
      },
    };
  }

  // Cache miss — fall back to the slow public WFS
  return fetchParcelFromWfs(ko, trimmedBroj, reference);
}

type WfsParcelProps = {
  nationalCadastralReference?: string;
  label?: string;
  areaValue?: { value?: number; "@uom"?: string } | number;
};

type WfsResponse = {
  features?: Array<{
    type: "Feature";
    id?: string;
    geometry: Feature<Polygon>["geometry"];
    properties: WfsParcelProps;
  }>;
};

function extractArea(props: WfsParcelProps): number | null {
  const v = props.areaValue;
  if (typeof v === "number") return v;
  if (v && typeof v === "object" && typeof v.value === "number") return v.value;
  return null;
}

async function fetchParcelFromWfs(
  ko: Ko,
  broj: string,
  reference: string
): Promise<ParcelLookupResult> {
  const cql = `nationalCadastralReference='${reference}'`;
  const url =
    `${WFS_URL}?service=WFS&version=2.0.0&request=GetFeature` +
    `&typeNames=cp:CadastralParcel` +
    `&outputFormat=application/json` +
    `&srsName=EPSG:4326` +
    `&CQL_FILTER=${encodeURIComponent(cql)}`;

  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 86400 },
    });
    if (!res.ok) {
      return {
        feature: null,
        ko,
        error: `Greška kod dohvaćanja parcele (HTTP ${res.status}).`,
      };
    }
    const data = (await res.json()) as WfsResponse;
    const first = data.features?.[0];
    if (!first || !first.geometry || first.geometry.type !== "Polygon") {
      return {
        feature: null,
        ko,
        error: `Parcela ${broj} u k.o. ${ko.naziv} nije pronađena.`,
      };
    }
    return {
      ko,
      feature: {
        type: "Feature",
        geometry: first.geometry,
        properties: {
          ko: ko.naziv,
          broj,
          area: extractArea(first.properties),
          reference,
        },
      },
    };
  } catch {
    return {
      feature: null,
      ko,
      error: "Neuspjelo dohvaćanje parcele. Provjeri vezu i pokušaj ponovno.",
    };
  }
}

