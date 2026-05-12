import { type ClassValue, clsx } from "clsx";
import { differenceInDays, format, parseISO } from "date-fns";
import { hr } from "date-fns/locale";

export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}

const TODAY_OVERRIDE = "2026-04-26";

export function relativeDateHR(isoDate: string): string {
  const today = parseISO(TODAY_OVERRIDE);
  const date = parseISO(isoDate);
  const days = differenceInDays(today, date);
  if (days === 0) return "danas";
  if (days === 1) return "jučer";
  if (days < 7) return `prije ${days} dana`;
  if (days < 14) return "prije tjedan dana";
  if (days < 30) return `prije ${Math.floor(days / 7)} tjedna`;
  if (days < 60) return "prije mjesec dana";
  if (days < 365) return `prije ${Math.floor(days / 30)} mjeseci`;
  return format(date, "d. MMMM yyyy.", { locale: hr });
}

export function formatDateHR(isoDate: string): string {
  return format(parseISO(isoDate), "d. MMMM yyyy.", { locale: hr });
}

export function planTypeLabel(code: string): string {
  const labels: Record<string, string> = {
    PPUO: "Prostorni plan uređenja",
    GUP: "Generalni urbanistički plan",
    UPU: "Urbanistički plan uređenja",
    DPU: "Detaljni plan uređenja",
    "PPŽ": "Prostorni plan županije",
    PPZ: "Prostorni plan županije",
  };
  return labels[code] ?? code;
}
