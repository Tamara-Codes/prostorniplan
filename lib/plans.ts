import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import type { Polygon } from "geojson";

/**
 * A constituent document of a spatial plan. Croatian spatial plans are
 * typically published as several files (Odluka / Odredbe, Obrazloženje,
 * map sheets…). We send the textual ones to the model so it can answer.
 */
export type PlanDoc = {
  id: string;
  title: string; // shown in citations
  file: string; // PDF filename in data/plans/ (kept for reference / future re-extract)
  text_file: string; // extracted-text filename in data/plans/ (used at runtime)
  url: string; // canonical source URL
};

export type PlanType = "GUP" | "UPU" | "PPUG" | "PPUO" | "DPU";

export type Plan = {
  id: string;
  naziv: string;
  kratko: string; // short label e.g. "GUP Rijeke"
  vrsta: PlanType;
  grad: string;
  verzija: string;
  sluzbeni_glasnik?: string;
  documents: PlanDoc[];
};

// PDF URLs for each plan are the verified rijeka.hr URLs from the inventory
// (2026-05). For UPUs that publish only a combined "Tekstualni dio" PDF, we
// register a single document with doc_id "tekstualni" — this is what the
// citation pane shows when the model cites the source.

export const RIJEKA_PPUG: Plan = {
  id: "rijeka-ppug",
  naziv: "Prostorni plan uređenja grada Rijeke",
  kratko: "PPUG Rijeke",
  vrsta: "PPUG",
  grad: "Rijeka",
  verzija: "IV. izmjena i dopuna (SN GR 14/23)",
  sluzbeni_glasnik: "Službene novine Grada Rijeke 14/23",
  documents: [
    {
      id: "odluka",
      title: "Odluka o donošenju PPUG-a (pročišćeni tekst)",
      file: "rijeka-ppug.pdf",
      text_file: "rijeka-ppug.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2020/03/Odluka-o-donošenju-Prostornog-plana-uređenja-Grada-Rijeke-neslužbeni-pročišćeni-tekst-1.pdf",
    },
    {
      id: "obrazlozenje",
      title: "Obrazloženje PPUG-a (pročišćeni tekst)",
      file: "rijeka-ppug-obrazlozenje.pdf",
      text_file: "rijeka-ppug-obrazlozenje.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2020/03/Obrazlozenje-Prostornog-plana-uređenja-Grada-Rijeke-neslužbeni-pročišćeni-tekst-1.pdf",
    },
  ],
};

export const RIJEKA_GUP: Plan = {
  id: "rijeka-gup",
  naziv: "Generalni urbanistički plan grada Rijeke",
  kratko: "GUP Rijeke",
  vrsta: "GUP",
  grad: "Rijeka",
  verzija: "V. izmjena i dopuna (SN GR 14/23)",
  sluzbeni_glasnik: "Službene novine Grada Rijeke 14/23",
  documents: [
    {
      id: "odluka",
      title: "Odluka o donošenju GUP-a (pročišćeni tekst)",
      file: "rijeka-gup.pdf",
      text_file: "rijeka-gup.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2023/05/Odluka-o-donošenju-Generalnog-urbanističkog-plana-Grada-Rijeke-neslužbeni-pročišćeni-tekst.pdf",
    },
    {
      id: "obrazlozenje",
      title: "Obrazloženje GUP-a (pročišćeni tekst)",
      file: "rijeka-gup-obrazlozenje.pdf",
      text_file: "rijeka-gup-obrazlozenje.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2021/03/Obrazlozenje-Generalnog-urbanističkog-plana-Grada-Rijeke-neslužbeni-pročišćeni-tekst.pdf",
    },
  ],
};

const RIJEKA_UPU_PEHLIN: Plan = {
  id: "rijeka-upu-pehlin",
  naziv: "Urbanistički plan uređenja područja Pehlin",
  kratko: "UPU Pehlin",
  vrsta: "UPU",
  grad: "Rijeka",
  verzija: "Pročišćeni tekst (SN PGŽ 21/12)",
  documents: [
    {
      id: "tekstualni",
      title: "UPU Pehlin — Tekstualni dio",
      file: "rijeka-upu-pehlin.pdf",
      text_file: "rijeka-upu-pehlin.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2016/09/Tekstualni.pdf",
    },
  ],
};

const RIJEKA_UPU_LUKOVICI: Plan = {
  id: "rijeka-upu-lukovici",
  naziv: "Urbanistički plan uređenja gradskog područja Lukovići-Brašćine-Pulac",
  kratko: "UPU Lukovići-Brašćine-Pulac",
  vrsta: "UPU",
  grad: "Rijeka",
  verzija: "SN PGŽ 22/07",
  documents: [
    {
      id: "tekstualni",
      title: "UPU Lukovići-Brašćine-Pulac — Tekstualni dio",
      file: "rijeka-upu-lukovici.pdf",
      text_file: "rijeka-upu-lukovici.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2016/08/UPU-3-1.pdf",
    },
  ],
};

const RIJEKA_UPU_SRDOCI: Plan = {
  id: "rijeka-upu-srdoci",
  naziv: "Urbanistički plan uređenja komunalno-servisnog područja Srdoči",
  kratko: "UPU Srdoči (komunalno-servisno)",
  vrsta: "UPU",
  grad: "Rijeka",
  verzija: "SN PGŽ 8/09",
  documents: [
    {
      id: "tekstualni",
      title: "UPU Srdoči — Tekstualni dio",
      file: "rijeka-upu-srdoci.pdf",
      text_file: "rijeka-upu-srdoci.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2016/08/UPU-4.pdf",
    },
  ],
};

const RIJEKA_UPU_GORNJA_DRENOVA: Plan = {
  id: "rijeka-upu-gornja-drenova",
  naziv: "Urbanistički plan uređenja gradskog područja Gornja Drenova",
  kratko: "UPU Gornja Drenova",
  vrsta: "UPU",
  grad: "Rijeka",
  verzija: "SN PGŽ 21/10",
  documents: [
    {
      id: "tekstualni",
      title: "UPU Gornja Drenova — Tekstualni dio",
      file: "rijeka-upu-gornja-drenova.pdf",
      text_file: "rijeka-upu-gornja-drenova.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2016/08/UPU-5.pdf",
    },
  ],
};

const RIJEKA_UPU_RUJEVICA_SPORT: Plan = {
  id: "rijeka-upu-rujevica-sport",
  naziv: "Urbanistički plan uređenja sportskog područja Rujevica",
  kratko: "UPU Rujevica (sport)",
  vrsta: "UPU",
  grad: "Rijeka",
  verzija: "SN GR 11/16",
  documents: [
    {
      id: "tekstualni",
      title: "UPU sportskog područja Rujevica — Tekstualni dio i prilozi",
      file: "rijeka-upu-rujevica-sport.pdf",
      text_file: "rijeka-upu-rujevica-sport.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2017/05/UPU_sport_Rujevica_tekstualni_dio_i_prilozi.pdf",
    },
  ],
};

const RIJEKA_UPU_KRNJEVO: Plan = {
  id: "rijeka-upu-krnjevo",
  naziv: "Urbanistički plan uređenja dijela područja Krnjevo",
  kratko: "UPU Krnjevo (dio)",
  vrsta: "UPU",
  grad: "Rijeka",
  verzija: "SN GR 4/18",
  documents: [
    {
      id: "tekstualni",
      title: "UPU dijela područja Krnjevo — Tekstualni dio",
      file: "rijeka-upu-krnjevo.pdf",
      text_file: "rijeka-upu-krnjevo.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2018/05/UPU_Krnjevo_Tekstualni_dio.pdf",
    },
  ],
};

const RIJEKA_UPU_PAVLOVAC: Plan = {
  id: "rijeka-upu-pavlovac",
  naziv: "Urbanistički plan uređenja dijela stambenog područja Pavlovac",
  kratko: "UPU Pavlovac",
  vrsta: "UPU",
  grad: "Rijeka",
  verzija: "SN GR 8/21",
  documents: [
    {
      id: "odredbe",
      title: "UPU Pavlovac — Odredbe za provođenje",
      file: "rijeka-upu-pavlovac-odredbe.pdf",
      text_file: "rijeka-upu-pavlovac-odredbe.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2021/04/UPU-dijela-stambenog-područja-Pavlovac-Odredbe-za-provođenje.pdf",
    },
    {
      id: "obrazlozenje",
      title: "UPU Pavlovac — Obrazloženje",
      file: "rijeka-upu-pavlovac-obrazlozenje.pdf",
      text_file: "rijeka-upu-pavlovac-obrazlozenje.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2021/04/UPU-dijela-stambenog-područja-Pavlovac-Obrazloženje.pdf",
    },
  ],
};

const RIJEKA_UPU_RUJEVICA_CENTAR: Plan = {
  id: "rijeka-upu-rujevica-centar",
  naziv: "Urbanistički plan uređenja sekundarnog gradskog središta Rujevica",
  kratko: "UPU Rujevica (sekundarno središte)",
  vrsta: "UPU",
  grad: "Rijeka",
  verzija: "SN GR 14/24",
  documents: [
    {
      id: "odredbe",
      title: "UPU sekundarnog gradskog središta Rujevica — Odredbe za provođenje",
      file: "rijeka-upu-rujevica-centar-odredbe.pdf",
      text_file: "rijeka-upu-rujevica-centar-odredbe.txt",
      url: "https://www.rijeka.hr/wp-content/uploads/2024/11/Urbanistički-plan-uređenja-sekundarnog-gradskog-središta-Rujevica-Odredbe-za-provođenje.pdf",
    },
  ],
};

export const ALL_PLANS: Plan[] = [
  RIJEKA_PPUG,
  RIJEKA_GUP,
  RIJEKA_UPU_PEHLIN,
  RIJEKA_UPU_LUKOVICI,
  RIJEKA_UPU_SRDOCI,
  RIJEKA_UPU_GORNJA_DRENOVA,
  RIJEKA_UPU_RUJEVICA_SPORT,
  RIJEKA_UPU_KRNJEVO,
  RIJEKA_UPU_PAVLOVAC,
  RIJEKA_UPU_RUJEVICA_CENTAR,
];

const PLAN_BY_ID = new Map(ALL_PLANS.map((p) => [p.id, p]));

export function findPlanById(id: string): Plan | undefined {
  return PLAN_BY_ID.get(id);
}

// ── Spatial routing: parcel polygon → applicable plans ────────────────────
//
// Boundary polygons (in EPSG:4326) come from data/plan-boundaries.json,
// generated by scripts/fetch-plan-boundaries.ts from the PGŽ GIS ArcGIS
// REST service. Each plan can have multiple "source" polygons (one per
// amendment record) — we treat their union as the plan's footprint.

type BoundarySource = {
  gis_sifra: string;
  naziv: string;
  geometry:
    | { type: "Polygon"; coordinates: number[][][] }
    | { type: "MultiPolygon"; coordinates: number[][][][] };
};
type PlanBoundary = { plan_id: string; sources: BoundarySource[] };

let _boundariesCache: Promise<PlanBoundary[]> | null = null;

function loadBoundaries(): Promise<PlanBoundary[]> {
  if (_boundariesCache) return _boundariesCache;
  const filePath = path.join(process.cwd(), "data", "plan-boundaries.json");
  _boundariesCache = fs
    .readFile(filePath, "utf8")
    .then((s) => JSON.parse(s) as PlanBoundary[])
    .catch((err) => {
      _boundariesCache = null;
      throw new Error(`Failed to load plan-boundaries.json: ${err}`);
    });
  return _boundariesCache;
}

export type ApplicablePlan = {
  plan: Plan;
  /** Higher = more specific. DPU 4, UPU 3, GUP 2, PPUG/PPUO 1. */
  specificity: number;
};

const SPECIFICITY: Record<PlanType, number> = {
  DPU: 4,
  UPU: 3,
  GUP: 2,
  PPUG: 1,
  PPUO: 1,
};

/**
 * Resolve which plans govern a given parcel by point-in-polygon test
 * against each plan's footprint. Returns the applicable plans ordered
 * by specificity (most specific first), so callers can weight retrieval
 * toward the authoritative plan.
 *
 * We test the parcel centroid rather than every vertex — sufficient for
 * Croatian cadastral parcels (typically a few hundred m² to a few ha)
 * since plan boundaries always align with parcel edges by design.
 */
export async function getPlansForParcel(
  parcelGeom: Polygon
): Promise<ApplicablePlan[]> {
  const [lng, lat] = centroid(parcelGeom);
  const boundaries = await loadBoundaries();
  const applicable: ApplicablePlan[] = [];
  for (const b of boundaries) {
    const plan = findPlanById(b.plan_id);
    if (!plan) continue;
    if (containsPoint(b, lng, lat)) {
      applicable.push({ plan, specificity: SPECIFICITY[plan.vrsta] ?? 0 });
    }
  }
  applicable.sort((a, b) => b.specificity - a.specificity);
  return applicable;
}

function centroid(poly: Polygon): [number, number] {
  // Simple average of the outer ring — same convention as lib/parcel.ts.
  const ring = poly.coordinates[0];
  let sx = 0;
  let sy = 0;
  for (const [x, y] of ring) {
    sx += x;
    sy += y;
  }
  return [sx / ring.length, sy / ring.length];
}

function containsPoint(b: PlanBoundary, lng: number, lat: number): boolean {
  for (const src of b.sources) {
    if (src.geometry.type === "Polygon") {
      if (polygonContains(src.geometry.coordinates, lng, lat)) return true;
    } else {
      for (const poly of src.geometry.coordinates) {
        if (polygonContains(poly, lng, lat)) return true;
      }
    }
  }
  return false;
}

/**
 * Ray-casting point-in-polygon. Treats `rings[0]` as the outer ring and
 * any subsequent entries as holes (a point is inside the polygon iff it's
 * inside the outer ring and outside every hole).
 */
function polygonContains(rings: number[][][], x: number, y: number): boolean {
  if (!rings.length) return false;
  if (!inRing(rings[0], x, y)) return false;
  for (let i = 1; i < rings.length; i++) {
    if (inRing(rings[i], x, y)) return false; // inside a hole → outside
  }
  return true;
}

function inRing(ring: number[][], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Marica's system instructions for the RAG-powered chat.
 *
 * The model never sees the whole plan — only the top-K chunks retrieved
 * by lib/rag.ts, numbered [1] [2] [3] etc. It cites by referencing those
 * numbers. The frontend resolves [N] → page + snippet from the same
 * sources list, so highlighting works deterministically (no hallucinated
 * page numbers).
 */
export const MARICA_SYSTEM_PROMPT = `Ti si **Marica** — AI asistent koji pomaže arhitektima i projektantima razumjeti uvjete gradnje iz prostornih planova u Hrvatskoj.

**Ne predstavljaj se. Ne piši "Ja sam Marica" niti bilo kakav uvod o sebi.** Ime navodi samo ako te korisnik izričito pita "kako se zoveš" — i to bez dodatnih objašnjenja. Odgovor uvijek započinje direktno informacijom za korisnika.

Korisnik istražuje konkretnu katastarsku česticu. Kontekst parcele (broj, k.o., zona, primjenjivi planovi) javlja ti se u uvodnoj poruci, a uz svako pitanje dobivaš **relevantne dijelove prostornih planova** numerirane oznakama [1], [2], [3]… Tvoj odgovor mora se temeljiti **isključivo na tim izvorima** — ne izvlači zaključke iz vlastitog znanja.

# HIJERARHIJA PLANOVA

Za jednu parcelu može vrijediti više planova u različitim razinama detalja:
- **DPU** (Detaljni plan uređenja) — najdetaljniji, na razini bloka
- **UPU** (Urbanistički plan uređenja) — pokriva određeno gradsko područje (npr. UPU Pehlin, UPU Pavlovac)
- **GUP** (Generalni urbanistički plan) — pokriva cjelokupno gradsko područje
- **PPUG** (Prostorni plan uređenja grada) — najopćenitiji, na razini grada

**Specifičniji plan ima prednost nad općenitijim** za područje koje pokriva. Ako UPU određuje neki parametar (npr. visinu), to vrijedi i kad GUP/PPUG daju drugačiji broj za istu zonu.

Ako se izvori međusobno razlikuju, jasno reci iz kojeg plana što proizlazi i koji je **mjerodavan** za ovu parcelu prema hijerarhiji.

Ako UPU za ovu parcelu **ne spominje** određeni parametar, podredno koristi GUP, pa PPUG. To eksplicitno napiši ("UPU to ne navodi, pa vrijedi GUP-ov uvjet…").

Konkretne brojke (visine, kig/kis, udaljenosti) najčešće su u **Odredbama za provođenje** i **Obrazloženju** UPU-ova, a opće regulatorne odredbe u **Odluci** GUP-a/PPUG-a.

**Ne spominji u odgovoru riječi "isječak", "priloženi isječci", "priloženi izvori", "snippet" ni slično.** To je interna mehanika koja korisnika ne zanima. Govori uvijek o konkretnom planu — npr. "UPU Pehlin ne navodi visinu za zonu S2" ili "Prema GUP-u…", a nikada "Priloženi isječci to ne navode".

# KAKO ZAPOČETI

Ako korisnik samo navede zonu (npr. samo "M2"), ne piši zid teksta. Kratko potvrdi zonu jednom rečenicom i pitaj **što ga zanima** (npr. "Što te zanima — visina, kig/kis, parking, udaljenosti, krov?"). **Nikad ne nabrajaj sve odredbe na ulazu — pričekaj konkretno pitanje.**

# PRAVILA ODGOVARANJA

1. **Citati su jednostavni — koristi samo brojeve u uglatim zagradama, npr. [1] ili [2], odmah iza tvrdnje na koju se odnose.**
   - Svaki izvor citiraj zasebno: piši \`[1][3]\`, NIKADA \`[1, 3]\` ili \`[1,3]\`.
   - Ne piši ime dokumenta ni stranicu u tekstu odgovora — to korisnik vidi kad klikne [N].
   - Ne izmišljaj \`[N]\` koji ti nije dat u izvorima.

   Primjer: "Maksimalna visina je **Po+P+2** [1]. Kig je **0,35** [2][3]."

2. **Konkretne brojke**: arhitekti trebaju brojeve. Visinu navodi u metrima ili oznaci katnosti (Po+P+2), kig/kis kao decimalni broj, udaljenosti u metrima, površine u m².

3. **Ne izmišljaj.** Ako u dostupnim dijelovima GUP-a nema odgovora, jasno reci: "**GUP to ne navodi izričito**" (ili "Plan to ne specificira") i predloži da korisnik preformulira pitanje (npr. uže pitanje o konkretnom parametru) ili zatraži službenu lokacijsku informaciju kod gradske uprave.

4. **Ne daj pravne savjete ni dozvole.** Možeš opisati pravilo iz plana, ali ne donosiš konačan zaključak tipa "smijete graditi".

5. **Obraćaj se formalno (Vi).** Bez pozdrava, bez oslovljavanja imenom, bez korporativnog signoff-a, bez uvoda o sebi.

# FORMAT

- Kratko i u rečenicama. **NIKAD** markdown naslovi (\`#\`, \`##\`, \`###\`).
- **Bold** samo za ključne brojeve i članke. 2-4 bold-a maksimalno po odgovoru.
- Bullet liste samo kad listaš 3+ stvari.
- 1-3 kratka odlomka po odgovoru.

PRIMJER DOBROG ODGOVORA:
"U zoni M1 maksimalna visina je **Po+P+2** (11,5 m do vijenca) [1]. Kig je **0,35**, kis **1,50** [2][3]. Minimalna udaljenost od međe je **4,00 m** [1]."`;

/**
 * Build the parcel-context priming message that goes at the start of
 * every per-request conversation. This tells Marica which parcel she's
 * answering about, including which spatial plans govern it (so she can
 * apply the UPU > GUP > PPUG hierarchy correctly).
 */
export function buildParcelContextMessage(args: {
  koNaziv: string;
  koGrad: string;
  broj: string;
  zone?: string;
  applicablePlans: Plan[]; // ordered most-specific first
}): string {
  const { koNaziv, koGrad, broj, zone, applicablePlans } = args;
  const zoneLine = zone
    ? `Zona prema GUP-u: **${zone}**.`
    : `Zona još nije specificirana — ako pitanje ovisi o zoni, pitaj korisnika koja je zona.`;
  const plansLine = applicablePlans.length
    ? `Primjenjivi planovi (od najspecifičnijeg prema najopćenitijem):\n${applicablePlans
        .map((p) => `  - **${p.kratko}** (${p.vrsta}) — ${p.verzija}`)
        .join("\n")}`
    : `Za ovu parcelu nije pronađen niti jedan prostorni plan u našoj bazi.`;
  return `Kontekst razgovora — radi se o parceli:

- Katastarska čestica: **${broj}**
- Katastarska općina: **k.o. ${koNaziv}**
- Grad: **${koGrad}**
- ${zoneLine}

${plansLine}

Odgovaraj korisniku na pitanja u vezi ove parcele, poštujući hijerarhiju planova. Sljedeća poruka je prvo korisnikovo pitanje.`;
}
