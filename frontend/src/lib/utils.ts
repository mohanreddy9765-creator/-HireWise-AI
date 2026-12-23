import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatScore(score: number | null | undefined): string {
  if (score === null || score === undefined) return "0";
  return Math.round(score).toString();
}

export function formatRecommendation(rec: string): { label: string; color: string } {
  switch (rec) {
    case "strong_match":
      return { label: "Strong Match", color: "bg-emerald-100 text-emerald-800 border-emerald-200" };
    case "potential_match":
      return { label: "Potential Match", color: "bg-blue-100 text-blue-800 border-blue-200" };
    case "needs_review":
      return { label: "Needs Review", color: "bg-amber-100 text-amber-800 border-amber-200" };
    case "low_match":
      return { label: "Low Match", color: "bg-rose-100 text-rose-800 border-rose-200" };
    default:
      return { label: rec || "Unknown", color: "bg-slate-100 text-slate-700 border-slate-200" };
  }
}

export function formatDecision(dec: string): { label: string; color: string } {
  switch (dec) {
    case "shortlisted":
      return { label: "Shortlisted", color: "bg-emerald-100 text-emerald-800" };
    case "interview":
      return { label: "Interview", color: "bg-indigo-100 text-indigo-800" };
    case "hold":
      return { label: "On Hold", color: "bg-amber-100 text-amber-800" };
    case "rejected":
      return { label: "Rejected", color: "bg-rose-100 text-rose-800" };
    default:
      return { label: "Pending Review", color: "bg-slate-100 text-slate-700" };
  }
}

export function formatScreeningDateTime(iso?: string | null): { date: string; time: string } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const date = d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const time = d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return { date, time };
}
