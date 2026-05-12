import { cn } from "@/lib/utils";
import MarkdownText from "./MarkdownText";
import ThinkingIndicator from "./ThinkingIndicator";

type Props = {
  role: "user" | "model";
  content: string;
  pending?: boolean;
};

export default function ChatBubble({ role, content, pending }: Props) {
  const isUser = role === "user";
  const showThinking = pending && !isUser && !content;
  return (
    <div className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[92%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-[15px]",
          isUser
            ? "bg-navy-800 text-white rounded-br-md whitespace-pre-wrap"
            : "bg-white border border-sand-200/80 text-navy-800 rounded-bl-md shadow-sm"
        )}
      >
        {showThinking ? (
          <ThinkingIndicator />
        ) : isUser ? (
          <>{content}</>
        ) : (
          <MarkdownText text={content} />
        )}
        {pending && !showThinking ? (
          <span className="inline-block w-1.5 h-4 ml-1 bg-current opacity-50 animate-pulse align-middle" />
        ) : null}
      </div>
    </div>
  );
}
