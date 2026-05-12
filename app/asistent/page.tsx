"use client";

import { useEffect, useRef, useState } from "react";
import ChatBubble from "@/components/ChatBubble";

type Message = { role: "user" | "model"; content: string };

const SUGGESTIONS = [
  "Što se mijenja u Crikvenici?",
  "Postoje li promjene koje utječu na poslovne zone?",
  "Koje općine kasne s pročišćenim tekstom?",
  "Sažmi mi sve promjene iz zadnja 3 dana.",
];

const INITIAL: Message = {
  role: "model",
  content:
    "Bok, ja sam PePe. Mogu Vam objasniti što se promijenilo u općinama koje pratite, kako promjene utječu na Vaše projekte, i pokazati izvore. Što Vas zanima?",
};

export default function AsistentPage() {
  const [messages, setMessages] = useState<Message[]>([INITIAL]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function send(text: string) {
    if (!text.trim() || streaming) return;
    const next: Message[] = [
      ...messages,
      { role: "user", content: text },
      { role: "model", content: "" },
    ];
    setMessages(next);
    setInput("");
    setStreaming(true);

    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: next.slice(0, -1).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      if (!r.ok || !r.body) {
        const errText = (await r.text().catch(() => "")) || `HTTP ${r.status}`;
        setMessages((cur) => {
          const copy = [...cur];
          copy[copy.length - 1] = { role: "model", content: `Greška: ${errText}` };
          return copy;
        });
        setStreaming(false);
        return;
      }
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMessages((cur) => {
          const copy = [...cur];
          copy[copy.length - 1] = { role: "model", content: acc };
          return copy;
        });
      }
    } catch {
      setMessages((cur) => {
        const copy = [...cur];
        copy[copy.length - 1] = {
          role: "model",
          content: "Došlo je do greške u dohvatu odgovora.",
        };
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="max-w-content mx-auto px-4 sm:px-5 py-6 sm:py-10">
      <header className="mb-5 sm:mb-7">
        <div className="stamp text-coral-600 mb-3 sm:mb-4">
          <span aria-hidden>💬</span> Razgovor s PePe-om
        </div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl lg:text-4xl text-navy-900 leading-tight mb-1">
          Pitajte <span className="italic text-coral-500">PePe</span> što Vas zanima.
        </h1>
        <p className="text-sm sm:text-base text-navy-500">
          PePe (Prostorni Plan) zna sve o Vašim općinama. Ne izmišlja podatke — ako nešto ne zna, jasno će reći.
        </p>
      </header>

      <div className="bg-white rounded-2xl border border-sand-200/80 flex flex-col h-[calc(100dvh-280px)] sm:h-[calc(100dvh-260px)] lg:h-[calc(100dvh-220px)] min-h-[400px] overflow-hidden">
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-3">
          {messages.map((m, i) => {
            const isPendingStream =
              streaming &&
              i === messages.length - 1 &&
              m.role === "model" &&
              !m.content;
            return (
              <div key={i}>
                <ChatBubble
                  role={m.role}
                  content={m.content}
                  pending={isPendingStream}
                />
              </div>
            );
          })}

          {messages.length === 1 ? (
            <div className="pt-3 space-y-2">
              <p className="text-[10px] uppercase tracking-wider font-bold text-navy-400 mb-2">
                Predloženo
              </p>
              <div className="grid sm:grid-cols-2 gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="text-left rounded-xl border border-sand-200 bg-sand-50/60 px-4 py-3 text-sm text-navy-700 hover:border-coral-200 hover:bg-coral-50/40 hover:text-coral-700 transition-all"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <div ref={scrollRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="border-t border-sand-200/80 bg-sand-50/40 p-3 sm:p-4 flex items-end gap-2 sm:gap-3"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pitajte nešto…"
            rows={1}
            className="flex-1 resize-none rounded-xl border border-sand-200 bg-white px-4 py-2.5 text-[15px] focus:outline-none focus:border-coral-400 focus:ring-2 focus:ring-coral-100 transition-colors"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
          />
          <button
            type="submit"
            disabled={!input.trim() || streaming}
            className="shrink-0 rounded-full bg-coral-500 hover:bg-coral-600 text-white h-11 w-11 flex items-center justify-center disabled:opacity-40 disabled:hover:bg-coral-500 transition-colors"
            aria-label="Pošalji"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 12l18-9-9 18-2-7-7-2z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </form>
      </div>
    </div>
  );
}
