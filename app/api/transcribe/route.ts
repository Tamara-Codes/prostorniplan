import { GoogleGenerativeAI } from "@google/generative-ai";

export const runtime = "nodejs";

// Flash-Lite is the smallest/fastest 2.5 multimodal model — typically
// 1-2s for a few-second clip versus 3-6s for full Flash. Quality is
// slightly lower but plenty for short conversational queries.
const TRANSCRIBE_MODEL = "gemini-2.5-flash-lite";

// Terse prompt — fewer tokens, faster response. Croatian is anchored
// implicitly by example phrasing.
const TRANSCRIBE_PROMPT =
  "Transkribiraj na hrvatskom. Vrati samo tekst, bez navodnika i objašnjenja.";

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonError("GEMINI_API_KEY nije postavljen u .env.local", 500);
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError("Neispravan upload (očekujem multipart/form-data).", 400);
  }
  const audio = form.get("audio");
  if (!(audio instanceof Blob)) {
    return jsonError("Nedostaje audio datoteka u polju 'audio'.", 400);
  }
  if (audio.size === 0) {
    return jsonError("Audio datoteka je prazna.", 400);
  }
  if (audio.size > 20 * 1024 * 1024) {
    return jsonError("Audio datoteka je prevelika (max 20 MB).", 413);
  }

  const mimeType = audio.type || "audio/webm";
  const buffer = Buffer.from(await audio.arrayBuffer());
  const base64 = buffer.toString("base64");

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: TRANSCRIBE_MODEL });
    const result = await model.generateContent([
      { inlineData: { mimeType, data: base64 } },
      { text: TRANSCRIBE_PROMPT },
    ]);
    const text = (result.response.text() ?? "")
      .trim()
      .replace(/^["“„']|["”"']$/g, "");
    return Response.json({ text });
  } catch (err) {
    return jsonError(
      "Nisam uspjela transkribirati snimku. Pokušaj ponovno.",
      500,
      err
    );
  }
}

function jsonError(message: string, status: number, detail?: unknown): Response {
  const body: Record<string, unknown> = { error: message };
  if (detail) body.detail = detail instanceof Error ? detail.message : String(detail);
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
