/**
 * For each plan in data/plan-boundaries.json, find a handful of real
 * cadastral parcels whose centroid falls inside the plan's footprint.
 * Outputs a markdown table the user can paste into the app to test
 * end-to-end (KO + parcela broj).
 *
 * Run with:
 *   node --experimental-strip-types scripts/find-test-parcels.ts
 */

import { promises as fs } from "node:fs";
import path from "node:path";

type Geom =
  | { type: "Polygon"; coordinates: number[][][] }
  | { type: "MultiPolygon"; coordinates: number[][][][] };

type PlanBoundary = {
  plan_id: string;
  sources: Array<{ gis_sifra: string; naziv: string; geometry: Geom }>;
};

type CachedParcel = {
  geometry: { type: "Polygon"; coordinates: number[][][] };
  area: number | null;
  label: string;
};

const KOS: Array<{ id: string; naziv: string; mbko: string }> = [
  { id: "stari-grad", naziv: "Stari grad", mbko: "324779" },
  { id: "susak",      naziv: "Sušak",      mbko: "338460" },
  { id: "drenova",    naziv: "Drenova",    mbko: "324523" },
  { id: "zamet",      naziv: "Zamet",      mbko: "324850" },
];

const SAMPLES_PER_PLAN = 3;

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");

function inRing(ring: number[][], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function polygonContains(rings: number[][][], x: number, y: number): boolean {
  if (!rings.length || !inRing(rings[0], x, y)) return false;
  for (let i = 1; i < rings.length; i++) if (inRing(rings[i], x, y)) return false;
  return true;
}

function geomContainsPoint(g: Geom, x: number, y: number): boolean {
  if (g.type === "Polygon") return polygonContains(g.coordinates, x, y);
  for (const poly of g.coordinates) if (polygonContains(poly, x, y)) return true;
  return false;
}

function centroid(rings: number[][][]): [number, number] {
  const ring = rings[0];
  let sx = 0, sy = 0;
  for (const [x, y] of ring) { sx += x; sy += y; }
  return [sx / ring.length, sy / ring.length];
}

async function main() {
  const boundariesPath = path.join(PROJECT_ROOT, "data", "plan-boundaries.json");
  const boundaries = JSON.parse(await fs.readFile(boundariesPath, "utf8")) as PlanBoundary[];

  // Load all cached parcels once, indexed by KO.
  const parcelsByKo = new Map<string, Array<{ ko_id: string; broj: string; lng: number; lat: number; area: number | null }>>();
  for (const ko of KOS) {
    const filePath = path.join(PROJECT_ROOT, "data", "cached-parcels", `${ko.mbko}.json`);
    const raw = await fs.readFile(filePath, "utf8");
    const data = JSON.parse(raw) as Record<string, CachedParcel>;
    const list: Array<{ ko_id: string; broj: string; lng: number; lat: number; area: number | null }> = [];
    for (const [key, val] of Object.entries(data)) {
      // key format: "<mbko>-<broj>"
      const broj = val.label || key.split("-").slice(1).join("-");
      const [lng, lat] = centroid(val.geometry.coordinates);
      list.push({ ko_id: ko.id, broj, lng, lat, area: val.area });
    }
    parcelsByKo.set(ko.id, list);
    console.error(`  ${ko.naziv.padEnd(12)}: ${list.length} parcels`);
  }

  // For each plan, find some parcels inside its footprint.
  console.log("\n# Test parcels per plan\n");
  console.log("| Plan | KO | Parcela | Area (m²) |");
  console.log("|------|----|---------|-----------|");
  for (const b of boundaries) {
    const matches: Array<{ ko_id: string; broj: string; area: number | null }> = [];
    outer: for (const ko of KOS) {
      const list = parcelsByKo.get(ko.id)!;
      for (const p of list) {
        let inside = false;
        for (const src of b.sources) {
          if (geomContainsPoint(src.geometry, p.lng, p.lat)) { inside = true; break; }
        }
        if (!inside) continue;
        // Prefer parcels with non-trivial area so the user gets something
        // realistic (not a 1 m² strip).
        if (p.area != null && p.area < 100) continue;
        matches.push({ ko_id: p.ko_id, broj: p.broj, area: p.area });
        if (matches.length >= SAMPLES_PER_PLAN) break outer;
      }
    }
    if (matches.length === 0) {
      console.log(`| ${b.plan_id} | _no matches_ | | |`);
    } else {
      for (const m of matches) {
        console.log(`| ${b.plan_id} | ${m.ko_id} | ${m.broj} | ${m.area ?? "—"} |`);
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
