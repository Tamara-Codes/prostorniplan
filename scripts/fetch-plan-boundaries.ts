/**
 * Pull plan-boundary polygons for the Rijeka corpus from the PGŽ regional
 * ArcGIS REST service. The same service feeds the national ISPU portal.
 *
 * Run with:
 *   node --experimental-strip-types scripts/fetch-plan-boundaries.ts
 *
 * Output: data/plan-boundaries.json — one entry per plan_id, with an array
 * of source polygons (some plans have multiple GIS_SIFRA entries due to
 * amendments, all sharing the same logical boundary but stored as separate
 * records on the AKTI layer).
 */

import { promises as fs } from "node:fs";
import path from "node:path";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const OUT_PATH = path.join(PROJECT_ROOT, "data", "plan-boundaries.json");

const SERVICE_BASE =
  "https://gisportal.pgz.hr/server/rest/services/PREGLEDNIK/AKTI/MapServer";

// Layer IDs documented in the rijeka-plan-sources memory note.
const LAYERS = {
  upu: 9,
  gup: 10,
  ppug: 11,
} as const;

/**
 * Manual mapping from the AKTI layer's GIS_SIFRA field to our local plan_id.
 * Some plans appear under multiple GIS_SIFRA codes (typically the original
 * Odluka and a later "izmjene i dopune" record) — they all map to the same
 * plan_id because they share the boundary.
 *
 * Pattern-based matching for PPUG and GUP because the layer carries
 * separate rows for each "akt" (donošenje, izmjene, pročišćeni tekst).
 */
const SIFRA_TO_PLAN_ID: Record<string, string> = {
  // UPU layer (9) — Rijeka UPUs use the Rij_UPU_* convention.
  Rij_UPU_17_old: "rijeka-upu-pehlin",
  Rij_UPU_17_old_A: "rijeka-upu-pehlin",
  Rij_UPU_GP_17: "rijeka-upu-lukovici",
  Rij_UPU_K3_1: "rijeka-upu-srdoci",
  Rij_UPU_GP_16: "rijeka-upu-gornja-drenova",
  Rij_UPU_Ruj: "rijeka-upu-rujevica-sport",
  Rij_UPU_Kr: "rijeka-upu-krnjevo",
  Rij_UPU_Pav: "rijeka-upu-pavlovac",
  Rij_UPU_K2_1_2: "rijeka-upu-rujevica-centar",
  // GUP layer (10) — only GUP1/GUP1_A are Rijeka (no Rij_ prefix on this layer).
  GUP1: "rijeka-gup",
  GUP1_A: "rijeka-gup",
  // PPUG layer (11) — PPUG13 is Rijeka.
  PPUG13: "rijeka-ppug",
};

type Polygon = {
  type: "Polygon";
  coordinates: number[][][];
};
type MultiPolygon = {
  type: "MultiPolygon";
  coordinates: number[][][][];
};

type GeoJsonFeature = {
  type: "Feature";
  properties: Record<string, unknown>;
  geometry: Polygon | MultiPolygon;
};

type GeoJsonResp = {
  type: "FeatureCollection";
  features: GeoJsonFeature[];
};

type PlanBoundary = {
  plan_id: string;
  sources: Array<{
    gis_sifra: string;
    naziv: string;
    sn_broj: string | null;
    pdf_link: string | null;
    geometry: Polygon | MultiPolygon;
  }>;
};

function planIdFor(sifra: string): string | null {
  return SIFRA_TO_PLAN_ID[sifra] ?? null;
}

/**
 * Per-layer WHERE filter. The AKTI service is inconsistent: the UPU layer
 * uses `Rij_*` prefixes, while the GUP and PPUG layers use bare numeric
 * codes (GUP1, PPUG13). So we filter UPU by SIFRA prefix and the others
 * by NAZIV containing "Rijek".
 */
const LAYER_WHERE: Record<number, string> = {
  9: "GIS_SIFRA LIKE 'Rij_%' AND STATUS_PP='VAŽEĆI'",
  10: "NAZIV LIKE '%Rijek%' AND STATUS_PP='VAŽEĆI'",
  11: "NAZIV LIKE '%Rijek%' AND STATUS_PP='VAŽEĆI'",
};

async function fetchLayer(layerId: number): Promise<GeoJsonFeature[]> {
  // The REST API supports f=geojson (lowercase) and outSR=4326 reprojection.
  const where = encodeURIComponent(LAYER_WHERE[layerId]);
  const url =
    `${SERVICE_BASE}/${layerId}/query` +
    `?where=${where}` +
    `&outFields=GIS_SIFRA,NAZIV,SN_BROJ,PDF_LINK_PUBLIC` +
    `&outSR=4326` +
    `&returnGeometry=true` +
    `&f=geojson`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Layer ${layerId} query failed: HTTP ${res.status}`);
  }
  const data = (await res.json()) as GeoJsonResp;
  return data.features ?? [];
}

async function main() {
  const byPlanId = new Map<string, PlanBoundary>();
  const unmapped: Array<{ sifra: string; naziv: string }> = [];

  for (const [name, id] of Object.entries(LAYERS)) {
    console.log(`Fetching layer ${id} (${name})…`);
    const features = await fetchLayer(id);
    console.log(`  ${features.length} features`);
    for (const f of features) {
      const sifra = String(f.properties.GIS_SIFRA ?? "");
      const naziv = String(f.properties.NAZIV ?? "");
      const planId = planIdFor(sifra);
      if (!planId) {
        unmapped.push({ sifra, naziv });
        continue;
      }
      const sn = (f.properties.SN_BROJ as string | null) || null;
      const pdfLink = (f.properties.PDF_LINK_PUBLIC as string | null) || null;
      const entry = byPlanId.get(planId) ?? { plan_id: planId, sources: [] };
      entry.sources.push({
        gis_sifra: sifra,
        naziv,
        sn_broj: sn,
        pdf_link: pdfLink,
        geometry: f.geometry,
      });
      byPlanId.set(planId, entry);
    }
  }

  // Stable order: by plan_id alphabetical
  const out = [...byPlanId.values()].sort((a, b) =>
    a.plan_id.localeCompare(b.plan_id)
  );

  await fs.writeFile(OUT_PATH, JSON.stringify(out, null, 2));
  console.log(`\nWrote ${out.length} plan boundaries to ${OUT_PATH}`);
  console.log(`  ${out.map((p) => `${p.plan_id} (${p.sources.length})`).join("\n  ")}`);

  if (unmapped.length > 0) {
    console.log(`\n${unmapped.length} unmapped GIS_SIFRA entries (silently skipped):`);
    const seen = new Set<string>();
    for (const u of unmapped) {
      if (seen.has(u.sifra)) continue;
      seen.add(u.sifra);
      console.log(`  ${u.sifra}: ${u.naziv.slice(0, 80)}`);
    }
  }
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
