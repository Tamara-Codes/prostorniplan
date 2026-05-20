import { GoogleGenerativeAI } from "@google/generative-ai";
import { startObservation, LangfuseOtelSpanAttributes } from "@langfuse/tracing";
import { KO_LIST } from "@/data/ko";
import {
  getPlansForParcel,
  buildParcelContextMessage,
  MARICA_SYSTEM_PROMPT,
} from "@/lib/plans";
import { fetchParcel } from "@/lib/wfs";
import {
  embedQuery,
  searchPlans,
  formatSourcesForPrompt,
  type RetrievedChunk,
  type PlanForSearch,
} from "@/lib/rag";

export const runtime = "nodejs";

type ChatMessage = { role: "user" | "model"; content: string };

type ChatRequest = {
  messages: ChatMessage[];
  koId: string;
  broj: string;
  zone?: string;
  sessionId?: string;
};

const TOP_K = 6;
const MIN_SIMILARITY = 0.45;
const CHAT_MODEL = "gemini-2.5-flash";
const EMBED_MODEL = "gemini-embedding-001";

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonError("GEMINI_API_KEY nije postavljen u .env.local", 500);
  }

  const { messages, koId, broj, zone, sessionId: clientSessionId } =
    (await req.json()) as ChatRequest;
  if (!messages?.length) return jsonError("No messages", 400);

  const ko = KO_LIST.find((k) => k.id === koId);
  if (!ko) return jsonError("Unknown KO", 400);

  // Resolve which plans actually govern this parcel by point-in-polygon
  // against each plan's footprint. This replaces the old KO→plan mapping
  // and lets a parcel pull from multiple plans (UPU + GUP + PPUG).
  const parcelLookup = await fetchParcel(ko.id, broj.trim());
  if (!parcelLookup.feature) {
    return jsonError(
      parcelLookup.error ?? "Parcela nije pronađena.",
      404
    );
  }
  const applicable = await getPlansForParcel(parcelLookup.feature.geometry);
  if (applicable.length === 0) {
    return jsonError(
      `Trenutno još nemamo učitan prostorni plan koji pokriva ovu parcelu.`,
      400
    );
  }
  const planSearchSpecs: PlanForSearch[] = applicable.map(({ plan, specificity }) => ({
    id: plan.id,
    kratko: plan.kratko,
    vrsta: plan.vrsta,
    specificity,
  }));

  // Last user turn is the question we retrieve against.
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser) return jsonError("No user message", 400);

  // ── Trace root: one trace per chat request, scoped to this parcel ─────
  // We open observations manually (not via startActiveObservation) because
  // the response streams asynchronously after this function returns, and
  // we need the span to stay alive until the stream finishes.
  const trace = startObservation(
    "marica-chat",
    {
      input: { question: lastUser.content, zone: zone ?? null },
      metadata: {
        ko_id: ko.id,
        ko_naziv: ko.naziv,
        broj: broj.trim(),
        plan_ids: planSearchSpecs.map((p) => p.id),
        zone: zone ?? null,
        message_count: messages.length,
      },
    },
    { asType: "span" }
  );

  // Trace-level attributes (sessionId, tags) aren't read from the options
  // object above — the SDK only picks up input/output/metadata there. We set
  // them directly on the root OTel span so Langfuse groups every turn of the
  // same conversation under one Session. sessionId is generated client-side
  // per Chat mount; we fall back to a parcel key if the client omits it.
  const sessionId = clientSessionId?.trim() || `${ko.id}:${broj.trim()}`;
  trace.otelSpan.setAttribute(LangfuseOtelSpanAttributes.TRACE_SESSION_ID, sessionId);
  trace.otelSpan.setAttribute(LangfuseOtelSpanAttributes.TRACE_TAGS, [
    "chat",
    ...planSearchSpecs.map((p) => p.id),
  ]);

  // ── Retrieve ───────────────────────────────────────────────────────────
  let sources: RetrievedChunk[] = [];
  try {
    const queryText = buildRetrievalQuery(lastUser.content, zone);

    const embedSpan = trace.startObservation(
      "embed-query",
      {
        model: EMBED_MODEL,
        input: queryText,
        modelParameters: { task_type: "RETRIEVAL_QUERY", output_dimensionality: 768 },
      },
      { asType: "generation" }
    );
    let qVec: number[];
    try {
      qVec = await embedQuery(queryText, apiKey);
      embedSpan
        .update({
          output: { dimensions: qVec.length },
          usageDetails: { input: estimateTokens(queryText), output: 0 },
        })
        .end();
    } catch (err) {
      embedSpan
        .update({ level: "ERROR", statusMessage: errorMessage(err) })
        .end();
      throw err;
    }

    const retrieveSpan = trace.startObservation(
      "retrieve-chunks",
      { input: { top_k: TOP_K, min_similarity: MIN_SIMILARITY } },
      { asType: "span" }
    );
    const candidates = await searchPlans(planSearchSpecs, qVec, TOP_K);
    sources = candidates.filter((c) => c.similarity >= MIN_SIMILARITY);
    if (sources.length === 0 && candidates.length > 0) {
      // Don't strand the user on a hard threshold — keep the best couple.
      sources = candidates.slice(0, 3);
    }
    retrieveSpan
      .update({
        output: {
          returned: sources.length,
          top_similarity: sources[0]?.similarity ?? null,
          pages: sources.map((s) => s.page),
        },
      })
      .end();
  } catch (err) {
    trace.update({ level: "ERROR", statusMessage: errorMessage(err) }).end();
    return jsonError(
      "Nisam uspjela pretražiti prostorni plan. Pokušaj ponovno za par sekundi.",
      500,
      err
    );
  }

  // ── Build prompt ───────────────────────────────────────────────────────
  const parcelPrimer = buildParcelContextMessage({
    koNaziv: ko.naziv,
    koGrad: ko.grad,
    broj: broj.trim(),
    zone,
    applicablePlans: applicable.map((a) => a.plan),
  });
  const sourcesBlock = sources.length
    ? `Izvori iz prostornog plana (relevantni isječci, korigirano po semantičkoj sličnosti):\n\n${formatSourcesForPrompt(sources)}`
    : "Pretraga prostornog plana nije vratila relevantne isječke za ovo pitanje.";

  // Conversation history without the last user turn (we deliver it ourselves
  // after the sources block so the model "sees" the question with the
  // retrieved context immediately above it).
  const priorTurns = messages
    .slice(0, messages.lastIndexOf(lastUser))
    .map((m) => ({ role: m.role, parts: [{ text: m.content }] }));
  // Drop leading model turns so the conversation starts with a user role.
  const firstUserIdx = priorTurns.findIndex((m) => m.role === "user");
  const realPrior = firstUserIdx === -1 ? [] : priorTurns.slice(firstUserIdx);

  const contents = [
    { role: "user" as const, parts: [{ text: parcelPrimer }] },
    {
      role: "model" as const,
      parts: [{ text: `U redu, parcela ${broj} u k.o. ${ko.naziv}.` }],
    },
    ...realPrior,
    {
      role: "user" as const,
      parts: [{ text: `${sourcesBlock}\n\n---\n\nPitanje korisnika: ${lastUser.content}` }],
    },
  ];

  // ── Stream ─────────────────────────────────────────────────────────────
  const generation = trace.startObservation(
    "gemini-generate",
    {
      model: CHAT_MODEL,
      input: contents,
      metadata: {
        system_prompt_chars: MARICA_SYSTEM_PROMPT.length,
        sources_count: sources.length,
        sources_pages: sources.map((s) => s.page),
      },
    },
    { asType: "generation" }
  );

  let result;
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: CHAT_MODEL,
      systemInstruction: MARICA_SYSTEM_PROMPT,
    });
    result = await model.generateContentStream({ contents });
  } catch (err) {
    generation.update({ level: "ERROR", statusMessage: errorMessage(err) }).end();
    trace.update({ level: "ERROR", statusMessage: errorMessage(err) }).end();
    return jsonError("Nisam uspjela kontaktirati Gemini.", 500, err);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let accumulated = "";
      try {
        for await (const chunk of result.stream) {
          const text = chunk.text();
          if (text) {
            accumulated += text;
            controller.enqueue(encoder.encode(text));
          }
        }
        // Sources sentinel: a line the frontend parses to render the [N]
        // buttons with deterministic page+snippet metadata. We use a
        // sentinel + JSON payload so the prefix is harmless if it ever
        // leaks into the visible text (it won't — frontend strips it).
        const payload = sources.map((s, i) => ({
          n: i + 1,
          plan_id: s.plan_id,
          plan_kratko: s.plan_kratko,
          plan_vrsta: s.plan_vrsta,
          doc_id: s.doc_id,
          doc_title: s.doc_title,
          page: s.page,
          label: s.label,
          snippet: s.snippet,
          // Per-page line bboxes computed at indexing time from the
          // exact PDF text layer. The viewer draws rectangles directly,
          // no fuzzy text matching needed.
          bboxes: s.bboxes,
          similarity: s.similarity,
        }));
        controller.enqueue(encoder.encode(`\n\n__SOURCES__${JSON.stringify(payload)}`));

        // Gemini's final response carries usageMetadata (token counts).
        const final = await result.response;
        const usage = final.usageMetadata;
        generation
          .update({
            output: accumulated,
            usageDetails: usage
              ? {
                  input: usage.promptTokenCount,
                  output: usage.candidatesTokenCount,
                  total: usage.totalTokenCount,
                  ...(usage.cachedContentTokenCount != null
                    ? { cache_read_input_tokens: usage.cachedContentTokenCount }
                    : {}),
                }
              : undefined,
          })
          .end();
        trace.update({ output: accumulated }).end();
      } catch (err) {
        const msg = errorMessage(err);
        controller.enqueue(
          encoder.encode(`\n\n[greška u dohvatu odgovora: ${msg}]`)
        );
        generation
          .update({ output: accumulated, level: "ERROR", statusMessage: msg })
          .end();
        trace.update({ level: "ERROR", statusMessage: msg }).end();
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function buildRetrievalQuery(question: string, zone?: string): string {
  // Concatenate zone hint into the embedding query when present — it
  // sharpens retrieval for "u M1?" style follow-ups that omit context.
  return zone ? `Zona ${zone}. ${question}` : question;
}

function estimateTokens(text: string): number {
  // Rough estimate for the embedding's input-token cost line in Langfuse.
  // ~4 chars per token is the standard back-of-envelope ratio.
  return Math.ceil(text.length / 4);
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function jsonError(message: string, status: number, detail?: unknown): Response {
  const body: Record<string, unknown> = { error: message };
  if (detail) body.detail = detail instanceof Error ? detail.message : String(detail);
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
