"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { Ko } from "@/data/ko";
import ChatBubble from "./ChatBubble";
import type { TextCitation } from "./TextViewer";
import type { CitationMarker, SourceRef } from "./MarkdownText";

// Lazy-load the viewer so the chat bundle isn't penalised on first paint.
const TextViewer = dynamic(() => import("./TextViewer"), { ssr: false });

type Message = { role: "user" | "model"; content: string; sources?: SourceRef[] };

const SOURCES_SENTINEL = "__SOURCES__";

/** Pick a MediaRecorder MIME type that Gemini accepts and the browser supports. */
function pickRecorderMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return undefined;
}

/** Split a streamed chunk into visible text + optional sources JSON. */
function splitSources(raw: string): { text: string; sources?: SourceRef[] } {
  const idx = raw.indexOf(SOURCES_SENTINEL);
  if (idx === -1) return { text: raw };
  const text = raw.slice(0, idx).replace(/\n+$/, "");
  const jsonStr = raw.slice(idx + SOURCES_SENTINEL.length).trim();
  if (!jsonStr) return { text };
  try {
    const sources = JSON.parse(jsonStr) as SourceRef[];
    return { text, sources };
  } catch {
    return { text };
  }
}

type Props = {
  ko: Ko;
  broj: string;
  zone: string | null;
};

// Citation plan_id and doc title come from the per-source payload streamed
// from the API, so this component is plan-agnostic — works for any plan in
// the corpus (PPUG, GUP, UPU, DPU).

export default function Chat({ ko, broj, zone }: Props) {
  const initialGreeting = `Najprije odaberite zonu svoje parcele u legendi ispod karte, pa pitajte o uvjetima gradnje (visina, KIG, parking, udaljenosti).`;

  const [messages, setMessages] = useState<Message[]>([
    { role: "model", content: initialGreeting },
  ]);
  // One sessionId per Chat mount = one Langfuse session per conversation.
  // Reloading the page or navigating to a different parcel starts a new
  // conversation. The id is generated lazily so SSR and client agree.
  const sessionIdRef = useRef<string>("");
  if (!sessionIdRef.current && typeof crypto !== "undefined") {
    sessionIdRef.current = crypto.randomUUID();
  }
  const lastZoneRef = useRef<string | null>(null);

  // When the user picks a zone from the legend, drop a short confirmation
  // into the chat so they see the change was registered, and so Marica's
  // next answer can rely on the zone being in context.
  useEffect(() => {
    if (zone === lastZoneRef.current) return;
    lastZoneRef.current = zone;
    if (zone) {
      setMessages((curr) => [
        ...curr,
        {
          role: "model",
          content: `Odabrana zona: **${zone}**. Što vas zanima — visina, kig/kis, parking, udaljenosti?`,
        },
      ]);
    }
  }, [zone]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openCitation, setOpenCitation] = useState<TextCitation | null>(null);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  function handleCite({ plan_id, doc, page, label, bboxes, doc_title }: CitationMarker) {
    setOpenCitation({
      planId: plan_id,
      docId: doc,
      docTitle: doc_title || doc,
      page,
      label,
      bboxes,
    });
  }

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send() {
    const text = input.trim();
    if (!text || streaming) return;
    setError(null);

    const userMsg: Message = { role: "user", content: text };
    const assistantMsg: Message = { role: "model", content: "" };
    const nextMessages = [...messages, userMsg, assistantMsg];
    setMessages(nextMessages);
    setInput("");
    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.slice(0, -1), // exclude empty assistant placeholder
          koId: ko.id,
          broj,
          zone: zone ?? undefined,
          sessionId: sessionIdRef.current,
        }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null);
        setError(data?.error || `Greška (HTTP ${res.status}).`);
        // Remove the empty assistant placeholder
        setMessages((curr) => curr.slice(0, -1));
        setStreaming(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      // Stream chunks into the last assistant message. The trailing
      // `__SOURCES__<json>` sentinel is stripped from the visible text and
      // parsed into the message's sources list (used to wire up [N] buttons).
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        const { text, sources } = splitSources(acc);
        setMessages((curr) => {
          const copy = curr.slice();
          copy[copy.length - 1] = { role: "model", content: text, sources };
          return copy;
        });
      }
    } catch {
      setError("Greška u mreži. Pokušaj ponovno.");
      setMessages((curr) => curr.slice(0, -1));
    } finally {
      setStreaming(false);
      // Refocus the input
      inputRef.current?.focus();
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  async function startRecording() {
    if (recording || transcribing || streaming) return;
    setError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Glasovni unos nije podržan u ovom pregledniku.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      // Prefer formats Gemini reliably accepts; fall back to the browser default.
      const mime = pickRecorderMime();
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        recorderRef.current = null;
        void transcribe(blob);
      };
      recorder.start();
      setRecording(true);
    } catch {
      setError(
        "Ne mogu pristupiti mikrofonu. Provjeri dozvole u pregledniku."
      );
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    recorder.stop();
    setRecording(false);
  }

  async function transcribe(blob: Blob) {
    setTranscribing(true);
    try {
      const form = new FormData();
      const ext = blob.type.includes("ogg")
        ? "ogg"
        : blob.type.includes("mp4")
          ? "m4a"
          : "webm";
      form.append("audio", blob, `recording.${ext}`);
      const res = await fetch("/api/transcribe", {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => null)) as
        | { text?: string; error?: string }
        | null;
      if (!res.ok || !data) {
        setError(data?.error || `Greška u transkripciji (HTTP ${res.status}).`);
        return;
      }
      const text = (data.text ?? "").trim();
      if (!text) {
        setError("Nisam čula govor u snimci.");
        return;
      }
      // Append to whatever the user already typed; let them edit before sending.
      setInput((curr) => (curr ? `${curr} ${text}` : text));
      inputRef.current?.focus();
    } catch {
      setError("Greška u transkripciji. Pokušaj ponovno.");
    } finally {
      setTranscribing(false);
    }
  }

  // Stop the microphone if the user navigates away mid-recording.
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    };
  }, []);

  return (
    <div className="flex flex-col rounded-xl border-2 border-sand-200 bg-white h-full min-h-0">
      {/* Header */}
      <div className="px-5 py-4 border-b border-sand-200 flex items-center gap-2">
        <span className="text-coral-500 font-display font-bold text-lg">Marica</span>
        <span className="text-coral-400 text-sm">✦</span>
        <span className="ml-auto text-xs text-navy-400">
          Prostorni planovi · {ko.naziv}
        </span>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 sm:px-5 py-5 space-y-4"
      >
        {messages.map((m, i) => (
          <ChatBubble
            key={i}
            role={m.role}
            content={m.content}
            sources={m.sources}
            pending={streaming && i === messages.length - 1 && m.role === "model"}
            onCite={handleCite}
          />
        ))}
        {error && (
          <div className="rounded-lg bg-coral-50 border border-coral-200 text-coral-700 px-4 py-2.5 text-sm">
            {error}
          </div>
        )}
      </div>

      <TextViewer citation={openCitation} onClose={() => setOpenCitation(null)} />

      {/* Input */}
      <div className="border-t border-sand-200 p-3">
        <div className="flex items-center gap-2 rounded-lg border border-sand-200 bg-sand-50 px-3 py-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={streaming || recording || transcribing}
            placeholder={
              streaming
                ? "Marica piše…"
                : recording
                  ? "Snimam… klikni mikrofon za kraj"
                  : transcribing
                    ? "Prepoznajem govor…"
                    : 'Pitaj bilo što (npr. „Koja je max visina u M1?")'
            }
            rows={1}
            // appearance-none + border-0 neutralizes the inset border iOS
            // Safari draws on textareas (looks like a vertical line next to
            // the mic button).
            className="flex-1 bg-transparent text-navy-800 placeholder:text-navy-300 text-[15px] focus:outline-none resize-none py-1 appearance-none border-0 disabled:cursor-not-allowed"
          />
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            disabled={streaming || transcribing}
            className={`shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors ${
              recording
                ? "bg-coral-50 text-coral-500 hover:bg-coral-100 animate-pulse"
                : transcribing
                  ? "text-navy-300 cursor-wait"
                  : "text-navy-400 hover:text-coral-500 hover:bg-white disabled:text-navy-200 disabled:cursor-not-allowed"
            }`}
            aria-label={recording ? "Zaustavi snimanje" : "Snimi glasovnu poruku"}
            title={recording ? "Zaustavi snimanje" : "Glasovni unos (hrvatski)"}
          >
            {recording ? (
              <svg
                viewBox="0 0 20 20"
                width="14"
                height="14"
                aria-hidden
                fill="currentColor"
              >
                <rect x="4" y="4" width="12" height="12" rx="1.5" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                aria-hidden
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="9" y="2" width="6" height="11" rx="3" />
                <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
            )}
          </button>
          <button
            type="button"
            onClick={send}
            disabled={!input.trim() || streaming || recording || transcribing}
            className="shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full bg-coral-500 hover:bg-coral-600 disabled:bg-sand-200 disabled:cursor-not-allowed text-white transition-colors"
            aria-label="Pošalji"
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              aria-hidden
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="12" y1="19" x2="12" y2="5" />
              <polyline points="5 12 12 5 19 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
