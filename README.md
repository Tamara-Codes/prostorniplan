# prostorniplan — demo

Mobile-first demo of a spatial-plan monitoring product for Croatian architects/urbanists, built around the eKatalog (ISPU) data model. Tailored as a coffee-meeting demo for **Hrvoje** in **Primorsko-goranska županija**.

## Što demo pokazuje

- **Radar** — feed promjena za 5 općina koje Hrvoje prati (Crikvenica, Opatija, Rijeka, Lovran, Mošćenička Draga)
- **Detalj plana** — BILO/NOVO prikaz razlike za tri obrasca izmjene:
  1. Zamjena riječi (Crikvenica, čl. 23)
  2. Dodan novi članak (Crikvenica, čl. 17a)
  3. Wholesale zamjena stavka (Rijeka, čl. 8/3)
- **Kartografski prikaz** — Opatija UPU luke, side-by-side karta (stara vs. nova)
- **Compliance lag** — Lovran, pročišćeni tekst kasni 12 dana iznad zakonskog roka od 30 dana
- **Pending review** — Mošćenička Draga, čovjek-u-petlji (Tamara provjerava jer parser nije siguran)
- **Asistent (chatbot)** — Gemini-powered, pita o pratećim općinama; ne izmišlja
- **Postavke** — pretplaćene općine, vrste planova, kanali obavještavanja

## Pokretanje (lokalno)

```bash
cd /home/tamara/prostorniplan
cp .env.local.example .env.local
# uredi .env.local — postavi GEMINI_API_KEY (možeš koristiti isti kao u lex-radar)

npm install
npm run dev
# → http://localhost:3002
```

Otvori na mobitelu putem lokalne IP adrese (`ipconfig` ili `ip addr`) ako želiš testirati responsive UX prije coffee meetinga.

## Deployment (Vercel)

```bash
npx vercel --prod
# postavi GEMINI_API_KEY env var u Vercel UI-u
```

## Što je dummy, a što stvarno

| Sloj | Izvor |
|---|---|
| Imena općina, oznake planova (`HR-ISPU-...`), nazivi tipova plana (PPUO/UPU/DPU) | **Stvarno** — preuzeto iz eKatalog API-ja (`katalog.mgipu.hr`) |
| Tekstovi izmjena, BILO/NOVO sadržaj | **Ručno napisano** u stilu hrvatskog pravnog drafting-a; reprezentativno, ne stvarni dokumenti |
| Datumi `prije X dana` | Računato uz `2026-04-26` kao "danas" (vidi `lib/utils.ts`) |
| Karte | SVG mockupi (Opatija); pravi PDF-ovi u v1 |
| Asistent odgovori | Gemini 2.5 Flash, system prompt sadrži cijeli demo dataset → odgovori su koherentni s ostatkom UI-ja |

## Arhitektura

```
app/
  layout.tsx           — mobilni shell + bottom nav
  page.tsx             — / → /radar
  radar/page.tsx       — feed (filtrirano po pretplati)
  radar/[id]/page.tsx  — detalj plana (BILO/NOVO, karte, compliance, izvori)
  asistent/page.tsx    — chatbot UI (streaming)
  postavke/page.tsx    — postavke (statične toggles)
  api/chat/route.ts    — Gemini streaming endpoint

components/
  BottomNav.tsx        — fiksni donji nav (Radar/Asistent/Postavke)
  EventCard.tsx        — kartica u feedu
  DiffView.tsx         — BILO/NOVO renderer (tri obrasca)
  MapDiff.tsx          — side-by-side karte
  StatusBadge.tsx      — statusni badge (rendered/lag/pending)
  ChatBubble.tsx       — chat poruka

lib/
  data.ts              — typed wrapper oko data/*.json
  demo-context.ts      — gradi system prompt za Gemini iz demo podataka
  utils.ts             — datumi, klase, tip-labele

data/
  opcine.json          — Hrvoje + 5 PGZ općina + vrste planova
  events.json          — 5 detektiranih promjena (jedna od svake vrste)
```

## Koraci nakon demoa

Ako Hrvoje pristane:
1. Zamijeniti dummy izmjene stvarnim iz eKatalog API-ja (poll + parser, plan iz `findings.md`)
2. Dodati admin queue (`/admin/pending`) za niskopouzdane razlike
3. Stvarni email pipeline (Resend) preuzeti iz LexRadar-a
4. Backport pattern u LexRadar (Phase 2 iz `findings.md`)
