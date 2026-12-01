import { countryCode } from "@/shared/lib/countryFlags";

const DEFAULT_CURB_COLORS = ["#ef343e", "#f4f4f4"];
const CURB_COLORS: Record<string, readonly string[]> = {
  ae: ["#ef343e", "#16894b", "#f4f4f4", "#23262d"],
  be: ["#23262d", "#f6d548", "#ef343e"],
  br: ["#169253", "#ffdb3b", "#2f57aa"],
  gb: ["#2e4d91", "#f4f4f4", "#ef343e"],
  it: ["#009246", "#d9dde2", "#ce2b37"],
  nl: ["#ef343e", "#f4f4f4", "#3157a0"],
  us: ["#ef343e", "#f4f4f4", "#3157a0"]
};

export function curbPalette(country: string) {
  return CURB_COLORS[countryCode(country) ?? ""] ?? DEFAULT_CURB_COLORS;
}
