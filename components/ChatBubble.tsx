import { cn } from "@/lib/utils";
import MarkdownText, { type CitationMarker, type SourceRef } from "./MarkdownText";
import ThinkingIndicator from "./ThinkingIndicator";

type Props = {
  role: "user" | "model";
  content: string;
  sources?: SourceRef[];
  pending?: boolean;
  onCite?: (cite: CitationMarker) => void;
};

export default function ChatBubble({ role, content, sources, pending, onCite }: Props) {
  const isUser = role === "user";
  const showThinking = pending && !isUser && !content;
  return (
    <div className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[92%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-[15px]",
          isUser
            ? "bg-navy-800 text-white rounded-br-md whitespace-pre-wrap"
            : "bg-coral-50 border border-coral-200 text-navy-900 rounded-bl-md shadow-sm"
        )}
      >
        {showThinking ? (
          <ThinkingIndicator />
        ) : isUser ? (
          <>{content}</>
        ) : (
          <MarkdownText text={content} sources={sources} onCite={onCite} />
        )}
      </div>
    </div>
  );
}
