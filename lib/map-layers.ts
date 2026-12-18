/**
 * GUP Rijeke raster layers shown on the parcel map.
 *
 * The PGŽ ImageServer is a mosaic of ~230 scanned sheets: every edition of
 * the GUP (original plan 80, amendments 905, 1139, 1232, 1444, 1576) and
 * every thematic map (karta 1 namjena, 2 promet, 3.x infrastruktura,
 * 4.x uvjeti korištenja, kartogrami...). Each sheet only "switches on"
 * inside its own pixel-size window (MinPS/MaxPS in the catalog), so with
 * the server's default mosaic rule the picture changes with zoom: at one
 * zoom you get an overview kartogram, at the next a utilities sheet.
 *
 * Each layer below locks the mosaic to one thematic map's sheets
 * (esriMosaicLockRaster ignores the visibility windows, so the same map is
 * drawn at every zoom). The list order is the draw order (first wins where
 * sheets overlap), so the newest edition goes first and older editions only
 * fill areas the newer ones don't cover.
 *
 * IDs are catalog OBJECTIDs, from
 * `${GUP_IMAGE_SERVER}/query?where=1=1&outFields=OBJECTID,Name&f=json`.
 */
export const GUP_IMAGE_SERVER =
  "https://gisportal.pgz.hr/server/rest/services/UI/PGZ_MD_RASTER_4GUP/ImageServer";

export type GupLayerId =
  | "namjena"
  | "oblici-koristenja"
  | "nacin-gradnje"
  | "urbana-pravila";

export type GupLayerState = { visible: boolean; opacity: number };

export type GupLayerDef = {
  id: GupLayerId;
  /** Checkbox label in the "Slojevi" panel. */
  label: string;
  /** Small print under the label: which GUP sheets this is. */
  hint: string;
  rasterIds: readonly number[];
  /** Pane z-index; higher draws on top. Keep between 200 (tiles) and 400 (parcel outline). */
  zIndex: number;
  defaultVisible: boolean;
  defaultOpacity: number;
};

/** Karta 1 — Korištenje i namjena površina (land use zones). */
const LAND_USE_RASTER_IDS = [
  // 1576 — GUP Rijeka, V. izmjene i dopune (1576_karta1O-*, 1576_karta1R*)
  215, 216, 217, 218, 219, 220, 221, 222, 223, 224,
  // 1444 — IV. izmjene i dopune (1444_karta1-*)
  80, 81, 82, 83, 84, 85,
  // 1232 — izmjene i dopune (1232_karta1-*)
  61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74,
  // 1139 — izmjene i dopune (1139_karta1)
  2,
  // 905 — izmjene i dopune (905_kartaop*, 905_kartari*)
  50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60,
  // 80 — original GUP Grada Rijeke (80_karta0<sheet>)
  7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
] as const;

/*
 * Karte 4.5–4.7 — Oblici korištenja i način gradnje. These are three
 * separate maps of the same area, so each gets its own layer (a single
 * lock list would only ever show whichever map comes first).
 * 1576 splits each map into tiled sheets (e.g. 1576_karta47-2_3); older
 * editions only fill gaps. Karta 4.7.1 (1576_karta471, područja
 * zajedničkih obilježja) is a different map and is left out.
 */

/** Karta 4.5 — oblici korištenja (incl. mreža mikrocentara). */
const USE_FORMS_RASTER_IDS = [
  // 1576 — 1576_karta45-1_1..8, 45-2_1..6
  264, 265, 266, 267, 268, 269, 270, 271, 272, 273, 274, 275, 276, 277,
  // 1444 — 1444_karta45
  103,
  // 80 — 80_karta45
  37,
] as const;

/** Karta 4.6 — način gradnje (incl. potezi urbaniteta, područja nebodera). */
const BUILDING_MODE_RASTER_IDS = [
  // 1576 — 1576_karta46-1_1..6, 46-2_1..7
  278, 279, 280, 281, 282, 283, 284, 285, 286, 287, 288, 289, 290,
  // 1444 — 1444_karta46-1..5
  104, 105, 106, 107, 108,
  // 80 — 80_karta46
  38,
] as const;

/** Karta 4.7 — urbana pravila (numbered rules 1–19, čl. 90.–128a. odluke). */
const URBAN_RULES_RASTER_IDS = [
  // 1576 — 1576_karta47-1_1..6, 47-2_1..4, 47-3_1..4
  291, 292, 293, 294, 295, 296, 297, 298, 299, 300, 301, 302, 303, 304,
  // 1444 — 1444_karta47-1..5
  109, 110, 111, 112, 113,
  // 1232 — 1232_karta47
  79,
  // 905 — 905_karta47
  49,
  // 80 — 80_karta47
  39,
] as const;

export const GUP_LAYERS: readonly GupLayerDef[] = [
  {
    id: "namjena",
    label: "Namjena površina",
    hint: "GUP Rijeke, karta 1",
    rasterIds: LAND_USE_RASTER_IDS,
    zIndex: 350,
    defaultVisible: true,
    defaultOpacity: 0.55,
  },
  {
    id: "urbana-pravila",
    label: "Urbana pravila",
    hint: "GUP Rijeke, karta 4.7 · broj urbanog pravila",
    rasterIds: URBAN_RULES_RASTER_IDS,
    zIndex: 380,
    defaultVisible: false,
    defaultOpacity: 0.6,
  },
  {
    id: "nacin-gradnje",
    label: "Način gradnje",
    hint: "GUP Rijeke, karta 4.6 · potezi urbaniteta, neboderi",
    rasterIds: BUILDING_MODE_RASTER_IDS,
    zIndex: 370,
    defaultVisible: false,
    defaultOpacity: 0.6,
  },
  {
    id: "oblici-koristenja",
    label: "Oblici korištenja",
    hint: "GUP Rijeke, karta 4.5 · mikrocentri",
    rasterIds: USE_FORMS_RASTER_IDS,
    zIndex: 360,
    defaultVisible: false,
    defaultOpacity: 0.6,
  },
];
