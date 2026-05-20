/**
 * Catalog of planning zones (namjene) used in Rijeka's GUP.
 *
 * Source: Odluka o donošenju GUP-a, čl. 7-8 (građevinsko područje naselja).
 * Colors approximate the cartographic palette used on the GUP map sheets;
 * they are NOT yet sampled from the raster, so eyeball-match is expected.
 */

export type ZoneGroup =
  | "stambena"
  | "mjesovita"
  | "javna"
  | "gospodarska"
  | "sport"
  | "zelene"
  | "promet";

export type Zone = {
  code: string; // e.g. "M1", "D3", "Z1"
  name: string; // short human label
  description: string; // one-line explainer for tooltip
  color: string; // hex swatch shown in the legend
  group: ZoneGroup;
};

export type ZoneGroupMeta = {
  id: ZoneGroup;
  label: string;
};

export const ZONE_GROUPS: ZoneGroupMeta[] = [
  { id: "stambena", label: "Stambena" },
  { id: "mjesovita", label: "Mješovita" },
  { id: "javna", label: "Javna i društvena" },
  { id: "gospodarska", label: "Gospodarska" },
  { id: "sport", label: "Šport i rekreacija" },
  { id: "zelene", label: "Zelene površine" },
  { id: "promet", label: "Promet" },
];

export const RIJEKA_GUP_ZONES: Zone[] = [
  {
    code: "S",
    name: "Stambena",
    description: "Pretežito stambene građevine; dopuštene prateće djelatnosti.",
    color: "#fff2a8",
    group: "stambena",
  },
  {
    code: "M1",
    name: "Mješovita — pretežito stambena",
    description: "Stambeno-poslovno; stanovanje dominira.",
    color: "#ffc97a",
    group: "mjesovita",
  },
  {
    code: "M2",
    name: "Mješovita — pretežito poslovna",
    description: "Poslovno-stambeno; poslovne djelatnosti dominiraju.",
    color: "#e89a4d",
    group: "mjesovita",
  },
  {
    code: "D1",
    name: "Upravna i pravosudna",
    description: "Tijela uprave, sudovi.",
    color: "#c94f4f",
    group: "javna",
  },
  {
    code: "D2",
    name: "Socijalna",
    description: "Domovi, ustanove socijalne skrbi.",
    color: "#d8635f",
    group: "javna",
  },
  {
    code: "D3",
    name: "Zdravstvena",
    description: "Bolnice, klinike, domovi zdravlja.",
    color: "#e07474",
    group: "javna",
  },
  {
    code: "D4",
    name: "Predškolska",
    description: "Vrtići, jaslice.",
    color: "#ef9999",
    group: "javna",
  },
  {
    code: "D5",
    name: "Školska",
    description: "Osnovne škole.",
    color: "#f4adad",
    group: "javna",
  },
  {
    code: "D6",
    name: "Srednjoškolska",
    description: "Srednje škole.",
    color: "#f4adad",
    group: "javna",
  },
  {
    code: "D7",
    name: "Visoko učilište",
    description: "Fakulteti, sveučilište.",
    color: "#d8635f",
    group: "javna",
  },
  {
    code: "D8",
    name: "Kulturna",
    description: "Muzeji, galerije, kazališta.",
    color: "#c94f4f",
    group: "javna",
  },
  {
    code: "D9",
    name: "Vjerska",
    description: "Sakralne građevine.",
    color: "#b03e3e",
    group: "javna",
  },
  {
    code: "K1",
    name: "Poslovna — pretežito uslužna",
    description: "Uredi, uslužne djelatnosti.",
    color: "#b18ac9",
    group: "gospodarska",
  },
  {
    code: "K2",
    name: "Poslovna — pretežito trgovačka",
    description: "Trgovački centri, trgovine.",
    color: "#9d6fb8",
    group: "gospodarska",
  },
  {
    code: "K3",
    name: "Komunalno-servisna",
    description: "Servisi, komunalne djelatnosti.",
    color: "#82559d",
    group: "gospodarska",
  },
  {
    code: "T1",
    name: "Ugostiteljsko-turistička — hotel",
    description: "Hoteli.",
    color: "#e16fa1",
    group: "gospodarska",
  },
  {
    code: "R1",
    name: "Šport",
    description: "Sportski tereni, dvorane.",
    color: "#7ec46a",
    group: "sport",
  },
  {
    code: "R2",
    name: "Rekreacija",
    description: "Rekreacijske površine.",
    color: "#a7d68d",
    group: "sport",
  },
  {
    code: "Z1",
    name: "Javni park",
    description: "Parkovne površine.",
    color: "#4e9e3d",
    group: "zelene",
  },
  {
    code: "Z2",
    name: "Igralište",
    description: "Dječja i druga igrališta.",
    color: "#6fb05a",
    group: "zelene",
  },
  {
    code: "Z3",
    name: "Odmorište, vrt",
    description: "Manje zelene površine, vrtovi.",
    color: "#8fc079",
    group: "zelene",
  },
  {
    code: "Z",
    name: "Zaštitne zelene površine",
    description: "Zaštitno zelenilo (npr. uz prometnice).",
    color: "#3a7d2d",
    group: "zelene",
  },
  {
    code: "IS",
    name: "Infrastruktura / promet",
    description: "Prometne i infrastrukturne površine.",
    color: "#9a9a9a",
    group: "promet",
  },
];

export function findZone(code: string): Zone | undefined {
  const norm = code.trim().toUpperCase();
  return RIJEKA_GUP_ZONES.find((z) => z.code.toUpperCase() === norm);
}
