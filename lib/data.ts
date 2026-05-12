import opcineRaw from "@/data/opcine.json";
import eventsRaw from "@/data/events.json";
import plansRaw from "@/data/plans.json";

export type Opcina = {
  id: string;
  naziv: string;
  tip: "grad" | "općina";
  subscribed: boolean;
};

export type VrstaPlana = {
  code: string;
  naziv: string;
  subscribed: boolean;
};

export type User = {
  ime: string;
  firma: string;
  email: string;
};

export type Diff =
  | {
      id: string;
      clanak: string;
      stavak: string | null;
      pattern: "word_substitution";
      confidence: number;
      amendment_text: string;
      context_before: string;
      old_words: string;
      new_words: string;
      context_after: string;
    }
  | {
      id: string;
      clanak: string;
      stavak: string | null;
      pattern: "article_insertion";
      confidence: number;
      amendment_text: string;
      new_full_text: string;
    }
  | {
      id: string;
      clanak: string;
      stavak: string | null;
      pattern: "paragraph_replacement";
      confidence: number;
      amendment_text: string;
      old_full_text: string;
      new_full_text: string;
    };

export type Status = "rendered" | "compliance_lag" | "pending_review";

export type Event = {
  id: string;
  uuid: string;
  opcina_id: string;
  opcina_naziv: string;
  vrsta_plana: string;
  naziv_plana: string;
  oznaka: string;
  datum_objave: string;
  datum_stupanja: string;
  tip_promjene: "textual" | "kartografski";
  status: Status;
  sazetak: string;
  topic_tags: string[];
  izvori: {
    izmjena_pdf?: string;
    stari_plan_pdf?: string;
    stara_karta?: string;
    nova_karta?: string;
    ekatalog_url?: string;
  };
  diffs?: Diff[];
  compliance?: {
    zakonski_rok_dana: number;
    dana_proslo: number;
    dana_kasni: number;
    rok_isteka: string;
    danas: string;
    poruka: string;
  };
  pending_review?: {
    razlog: string;
    ocekivano_javljanje: string;
  };
};

export const opcineData = opcineRaw as {
  user: User;
  zupanija: { id: number; naziv: string };
  pretplaceno: Opcina[];
  vrste_planova: VrstaPlana[];
};

export const events = eventsRaw as Event[];

export function getEventById(id: string): Event | undefined {
  return events.find((e) => e.id === id);
}

/* ─────────────────── Plans (RAG corpus) ─────────────────── */

export type PlanSource =
  | "rekonstrukcija_unutar_roka"
  | "rekonstrukcija_zbog_kasnjenja"
  | "stara_verzija_pending_review"
  | "sluzbeni_procisceni_tekst";

export type PlanArticle = {
  broj: string;
  naslov: string;
  tekst: string;
};

export type Plan = {
  id: string;
  opcina_id: string;
  opcina_naziv: string;
  vrsta_plana: string;
  naziv: string;
  oznaka: string;
  verzija: string;
  datum_verzije: string;
  broj_clanaka: number;
  izvor: {
    tip: PlanSource;
    naslov: string;
    napomena: string;
  };
  izvori_pdf: string[];
  articles: PlanArticle[];
};

export const plans = plansRaw as Plan[];

export function getPlanById(id: string): Plan | undefined {
  return plans.find((p) => p.id === id);
}

export function plansForSubscribedOpcine(): Plan[] {
  const subscribed = new Set(
    opcineData.pretplaceno.filter((o) => o.subscribed).map((o) => o.id)
  );
  return plans.filter((p) => subscribed.has(p.opcina_id));
}
