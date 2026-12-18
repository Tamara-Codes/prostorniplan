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

export type GupLayerId = "namjena" | "urbana-pravila";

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

/**
 * Karte 4.5–4.7 — Uvjeti korištenja, uređenja i zaštite površina:
 * oblici korištenja i način gradnje ("urbana pravila").
 */
const URBAN_RULES_RASTER_IDS: readonly number[] = [
  // URBAN_RULES_IDS_PLACEHOLDER
];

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
    hint: "GUP Rijeke, karte 4.5–4.7 · oblici korištenja i način gradnje",
    rasterIds: URBAN_RULES_RASTER_IDS,
    zIndex: 360,
    defaultVisible: false,
    defaultOpacity: 0.6,
  },
];
