export type Ko = {
  /** URL-safe slug */
  id: string;
  /** Display name of the cadastral municipality */
  naziv: string;
  /** Containing city/town for grouping */
  grad: string;
  /** MBKO code used in the WFS nationalCadastralReference */
  mbko: string;
  /** Optional helper text shown in the dropdown */
  napomena?: string;
};

/**
 * Verified MBKO codes against api.uredjenazemlja.hr WFS (2026-05).
 * IMPORTANT: "Rijeka", "Trsat", "Kozala", "Plase", "Pehlin" are urban
 * districts, NOT separate katastarske općine. The whole city of Rijeka
 * sits under k.o. Sušak.
 */
export const KO_LIST: Ko[] = [
  {
    id: "stari-grad",
    naziv: "Stari grad",
    grad: "Rijeka",
    mbko: "324779",
    napomena: "povijesna jezgra Rijeke",
  },
  { id: "susak", naziv: "Sušak", grad: "Rijeka", mbko: "338460" },
  { id: "drenova", naziv: "Drenova", grad: "Rijeka", mbko: "324523" },
  { id: "zamet", naziv: "Zamet", grad: "Rijeka", mbko: "324850" },
  { id: "opatija", naziv: "Opatija", grad: "Opatija", mbko: "320005" },
  { id: "volosko", naziv: "Volosko", grad: "Opatija", mbko: "320170" },
  { id: "veprinac", naziv: "Veprinac", grad: "Opatija", mbko: "320161" },
];
