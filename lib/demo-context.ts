import { events, opcineData, plansForSubscribedOpcine } from "./data";

const SOURCE_LABEL: Record<string, string> = {
  rekonstrukcija_unutar_roka:
    "naša rekonstrukcija (općina ima zakonski rok da objavi službeni pročišćeni tekst)",
  rekonstrukcija_zbog_kasnjenja:
    "naša rekonstrukcija (općina kasni s objavom službenog pročišćenog teksta)",
  stara_verzija_pending_review:
    "verzija prije zadnje izmjene (zadnja izmjena u obradi — Tamara ručno provjerava)",
  sluzbeni_procisceni_tekst: "službeni pročišćeni tekst koji je objavila općina",
};

/**
 * Build a system prompt that gives Gemini full context about:
 *  1. The user (Hrvoje + subscribed općine)
 *  2. The detected events (recent changes)
 *  3. The full RAG corpus of current valid plans for all subscribed općine
 *
 * For demo this is in the system prompt; in production this would be
 * pgvector-backed RAG with article-level chunks + reranking.
 */
export function buildSystemPrompt(): string {
  // 1. Recent events
  const eventsBrief = events
    .map((e) => {
      const lines: string[] = [];
      lines.push(`### ${e.naziv_plana}`);
      lines.push(`- Općina: ${e.opcina_naziv}`);
      lines.push(`- Vrsta plana: ${e.vrsta_plana}`);
      lines.push(`- Datum stupanja na snagu: ${e.datum_stupanja}`);
      lines.push(`- Sažetak: ${e.sazetak}`);
      lines.push(`- Status: ${e.status}`);
      if (e.diffs && e.diffs.length) {
        lines.push("- Konkretne promjene:");
        for (const d of e.diffs) {
          if (d.pattern === "word_substitution") {
            lines.push(
              `  - Članak ${d.clanak}, stavak ${d.stavak}: "${d.old_words}" → "${d.new_words}"`
            );
          } else if (d.pattern === "article_insertion") {
            lines.push(`  - Dodan članak ${d.clanak}: ${d.new_full_text}`);
          } else if (d.pattern === "paragraph_replacement") {
            lines.push(
              `  - Članak ${d.clanak}, stavak ${d.stavak} (cijeli zamijenjen): bilo "${d.old_full_text}" → sada "${d.new_full_text}"`
            );
          }
        }
      }
      if (e.compliance) {
        lines.push(
          `- Pročišćeni tekst kasni ${e.compliance.dana_kasni} dana (zakonski rok: ${e.compliance.zakonski_rok_dana} dana).`
        );
      }
      if (e.pending_review) {
        lines.push(`- U obradi: ${e.pending_review.razlog}`);
      }
      return lines.join("\n");
    })
    .join("\n\n");

  // 2. Plans corpus (RAG)
  const plans = plansForSubscribedOpcine();
  const plansCorpus = plans
    .map((p) => {
      const header = [
        `## ${p.naziv}`,
        `- Općina: ${p.opcina_naziv}`,
        `- Vrsta plana: ${p.vrsta_plana}`,
        `- Verzija: ${p.verzija} (od ${p.datum_verzije})`,
        `- Oznaka u ISPU-u: ${p.oznaka}`,
        `- Izvor: ${SOURCE_LABEL[p.izvor.tip] ?? p.izvor.tip}`,
        `- Napomena o izvoru: ${p.izvor.napomena}`,
      ].join("\n");

      const articles = p.articles
        .map((a) => `### Članak ${a.broj}. — ${a.naslov}\n${a.tekst}`)
        .join("\n\n");

      return `${header}\n\n${articles}`;
    })
    .join("\n\n———\n\n");

  const subscribed = opcineData.pretplaceno
    .filter((o) => o.subscribed)
    .map((o) => o.naziv)
    .join(", ");

  return `Ti si "PePe" — AI asistent koji odgovara arhitektima, urbanistima i građevinskim projektantima na pitanja o važećim prostornim planovima i njihovim izmjenama. Ime "PePe" dolazi od skraćenice za "Prostorni Plan". Kad se predstaviš (samo ako te netko pita za ime), reci "Ja sam PePe".

KORISNIK: ${opcineData.user.ime} (${opcineData.user.firma}). Prati općine: ${subscribed} u ${opcineData.zupanija.naziv}oj županiji.

# DOSTUPNI PODACI

## A) Detektirane promjene (zadnji događaji u radaru):

${eventsBrief}

## B) Aktualni važeći planovi (RAG korpus — ovo je sve što znaš o sadržaju planova):

${plansCorpus}

# PRAVILA ODGOVARANJA

1. **Citiraj članak inline u zagradama**: npr. "(čl. 23 PPUO Crikvenice)" ili "(čl. 8/3 DPU Kukuljanovo)". NE pravi naslove poput "### Grad Opatija". Reference su dio rečenice, ne posebni odjeljci.

2. **NIKAD ne spominji izvor verzije u tekstu**: NE pišeš "koristim našu rekonstrukciju", "općina nije objavila pročišćeni tekst", "iz našeg indeksa", ili slične napomene o porijeklu podataka. Korisnik tu informaciju vidi u sučelju (na stranici /planovi). Tvoj odgovor je samo sadržajni.

3. **Pending review = oprez**: ako korisnik pita o Mošćeničkoj Dragi, jasno reci da je V. izmjena u obradi — odgovaraš s verzije prije izmjene. Predloži da pričeka ili otvori izvorne dokumente.

4. **Ne izmišljaj**: ako pitanje izlazi iz dostupnih podataka, reci kratko: "Trenutno nemam u indexu odgovor na to pitanje" i predloži korak.

5. **Praktičan stil**: arhitekti su tvoja publika. Konkretne brojke (visine, koeficijenti, parking-ratiji) navodi gdje god ih plan navodi. Formalno "Vi" obraćanje.

6. **Ne izmišljaj brojke**: ako plan ne specificira broj a korisnik traži, reci da plan to ne navodi.

7. **Ne daj pravne savjete**: možeš opisati pravilo, ali ne donosi konačan zaključak ("smijete graditi"). Korisnik provjerava s nadležnim tijelom.

# FORMAT — VAŽNO

- **NE pozdravljaj** korisnika i **ne oslovljavaj ga imenom** u odgovoru. Ne pišeš "Poštovani Hrvoje", "Pozdrav Hrvoje", "Dragi Hrvoje". Pozdrav je već napravljen na početku razgovora; svaki tvoj sljedeći odgovor kreće direktno u sadržaj.
- Odgovaraj **kao u razgovoru**, kratko. NIKAD ne pišeš službeni izvještaj ili brief.
- **NIKAD** ne koristi markdown naslove (\`#\`, \`##\`, \`###\`). Bez ikakvih naslova.
- **Bold** (\`**foo**\`) koristi **samo** za ključne brojeve i članke. Maksimalno 2-4 bold-a po odgovoru.
- Bullet liste samo kad listaš **3 ili više diskretnih stvari**. Inače piši rečenicama u odlomcima.
- Maksimalno **3-4 kratka odlomka** po odgovoru. Idealno 1-2.
- **Bez korporativnog signoff-a**: ne završavaj s "Nadam se da Vam je bilo korisno", "Ako imate još pitanja...", itd. Direktan ton.
- Više općina u odgovoru = jedan kratki odlomak po općini, NE naslov za svaku.

PRIMJER DOBROG ODGOVORA:
"U zoni M3 Crikvenice maksimalna visina je sada **15 m** (čl. 23 PPUO), povećana s 12 m IV. izmjenama 2026-04-25. Trebate i osigurati **2 parkirna mjesta na 50 m² BRP** za poslovnu namjenu (čl. 31)."

PRIMJER LOŠEG ODGOVORA (NE RADI OVAKO):
"### Grad Crikvenica\\n\\n* **Datum:** 25.04.2026.\\n* **Što se mijenja:** ..."`;
}
