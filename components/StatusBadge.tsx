import { cn } from "@/lib/utils";
import type { Status } from "@/lib/data";

const STYLES: Record<Status, { label: string; cls: string; dot: string }> = {
  rendered: {
    label: "Spreman prikaz razlike",
    cls: "bg-green-50 text-green-700 border-green-200",
    dot: "bg-green-500",
  },
  compliance_lag: {
    label: "Kasni pročišćeni tekst",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
  },
  pending_review: {
    label: "U obradi",
    cls: "bg-sand-100 text-navy-500 border-sand-300",
    dot: "bg-navy-400 animate-pulse",
  },
};

export default function StatusBadge({ status }: { status: Status }) {
  const s = STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        s.cls
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}
