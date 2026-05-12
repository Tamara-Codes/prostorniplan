import { GoogleGenerativeAI } from "@google/generative-ai";
import { buildSystemPrompt } from "@/lib/demo-context";

export const runtime = "nodejs";

type ChatMessage = { role: "user" | "model"; content: string };

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "GEMINI_API_KEY nije postavljen u .env.local" }),
      { status: 500, headers: { "content-type": "application/json" } }
    );
  }

  const { messages } = (await req.json()) as { messages: ChatMessage[] };
  if (!messages?.length) {
    return new Response(JSON.stringify({ error: "No messages" }), { status: 400 });
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    systemInstruction: buildSystemPrompt(),
  });

  // Convert to Gemini format. Last message is the new turn; rest become history.
  // Gemini requires history to start with a 'user' role — drop any leading
  // model turns (e.g. our initial greeting bubble) before passing to startChat.
  const rawHistory = messages.slice(0, -1).map((m) => ({
    role: m.role,
    parts: [{ text: m.content }],
  }));
  const firstUserIdx = rawHistory.findIndex((m) => m.role === "user");
  const history = firstUserIdx === -1 ? [] : rawHistory.slice(firstUserIdx);
  const last = messages[messages.length - 1];

  const chat = model.startChat({ history });
  const result = await chat.sendMessageStream(last.content);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of result.stream) {
          const text = chunk.text();
          if (text) controller.enqueue(encoder.encode(text));
        }
      } catch (err) {
        controller.enqueue(
          encoder.encode("\n\n[greška u dohvatu odgovora]")
        );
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
