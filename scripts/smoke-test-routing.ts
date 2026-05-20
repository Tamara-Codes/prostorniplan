/**
 * Smoke test: pick a few known Rijeka points and check the spatial routing
 * returns the expected plan set. Run with:
 *   node --experimental-strip-types scripts/smoke-test-routing.ts
 *
 * Inlines the same point-in-polygon math as lib/plans.ts (can't import the
 * "server-only"-marked module from a plain Node script).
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

const CASES: Array<{ name: string; lng: number; lat: number; expect?: string[] }> = [
  { name: "Pehlin area",            lng: 14.395, lat: 45.355, expect: ["rijeka-upu-pehlin"] },
  { name: "Pavlovac area",          lng: 14.337, lat: 45.358, expect: ["rijeka-upu-pavlovac"] },
  { name: "Gornja Drenova",         lng: 14.422, lat: 45.376, expect: ["rijeka-upu-gornja-drenova"] },
  { name: "Krnjevo",                lng: 14.4014, lat: 45.3383, expect: ["rijeka-upu-krnjevo"] },
  { name: "Rujevica sport",         lng: 14.404,  lat: 45.346,  expect: ["rijeka-upu-rujevica-sport"] },
  { name: "Rijeka centre (Korzo)",  lng: 14.443,  lat: 45.327,  expect: [] },
  { name: "Lukovići",               lng: 14.4442, lat: 45.3423, expect: ["rijeka-upu-lukovici"] },
  { name: "Srdoči (komunalno)",     lng: 14.3786, lat: 45.3580, expect: ["rijeka-upu-srdoci"] },
  { name: "Zagreb (negative)",      lng: 15.977, lat: 45.815, expect: [] },
];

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

function planContains(b: PlanBoundary, lng: number, lat: number): boolean {
  for (const s of b.sources) {
    if (s.geometry.type === "Polygon") {
      if (polygonContains(s.geometry.coordinates, lng, lat)) return true;
    } else {
      for (const poly of s.geometry.coordinates) {
        if (polygonContains(poly, lng, lat)) return true;
      }
    }
  }
  return false;
}

async function main() {
  const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
  const boundaries = JSON.parse(
    await fs.readFile(path.join(PROJECT_ROOT, "data", "plan-boundaries.json"), "utf8")
  ) as PlanBoundary[];

  let allOk = true;
  for (const c of CASES) {
    const matches = boundaries.filter((b) => planContains(b, c.lng, c.lat)).map((b) => b.plan_id);
    const expectOk = (c.expect ?? []).every((e) => matches.includes(e));
    if (!expectOk) allOk = false;
    console.log(
      `${expectOk ? "✓" : "✗"} ${c.name.padEnd(28)}  → ${matches.join(", ") || "(no plans)"}`
    );
  }
  if (!allOk) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
