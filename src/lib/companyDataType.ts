export type DataTypeDefensibility = "High" | "Medium" | "Low";

export type DataTypeCard = {
  id: number;
  name: string;
  description: string | null;
  defensibility: DataTypeDefensibility;
  color: string | null;
  summary: string | null;
} | null;

const DEFENSIBILITY_LEVELS: DataTypeDefensibility[] = ["High", "Medium", "Low"];

export function normalizeDefensibility(
  value: unknown
): DataTypeDefensibility | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+defensibility$/i, "");
  const hit = DEFENSIBILITY_LEVELS.find(
    (d) => d.toLowerCase() === trimmed.toLowerCase()
  );
  return hit ?? null;
}

function optionalString(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s.length > 0 ? s : null;
}

/** Parse `data_type` from Get_new_company (null when unset or id is 0). */
export function parseCompanyDataType(raw: unknown): DataTypeCard {
  if (raw == null) return null;
  if (typeof raw !== "object") return null;

  const o = raw as Record<string, unknown>;
  const id = o.id;
  if (typeof id !== "number" || !Number.isFinite(id) || id <= 0) return null;

  const name = optionalString(o.name);
  const defensibility = normalizeDefensibility(o.defensibility);
  if (!name || !defensibility) return null;

  return {
    id,
    name,
    description: optionalString(o.description),
    defensibility,
    color: optionalString(o.color),
    summary: optionalString(o.summary),
  };
}

/** Default tag colours when no colour comes from the API (table column). */
export const DEFENSIBILITY_TAG_COLORS: Record<DataTypeDefensibility, string> = {
  High: "#2E9E6B",
  Medium: "#D9A400",
  Low: "#D1523F",
};

/** Filter options for the Moat score filter (full labels as shown in the tag). */
export const MOAT_SCORE_FILTER_OPTIONS = DEFENSIBILITY_LEVELS.map(
  (d) => `${d} defensibility`
);

/** Short values ("High") sent as `moat_scores`; drops anything off the fixed list. */
export function toMoatScoreParams(values: unknown): DataTypeDefensibility[] {
  if (!Array.isArray(values)) return [];
  const out: DataTypeDefensibility[] = [];
  for (const v of values) {
    const level = normalizeDefensibility(v);
    if (level && !out.includes(level)) out.push(level);
  }
  return out;
}

export const DATA_TYPE_BADGE_FALLBACK_COLOR = "rgb(var(--palette-text-gray-400))";

/** Light badge background from a hex color; falls back to inset gray. */
export function dataTypeBadgeBackground(color: string | null): string {
  const hex = (color?.trim() || DATA_TYPE_BADGE_FALLBACK_COLOR).replace(
    /^#/,
    ""
  );
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    return `#${hex}22`;
  }
  return "var(--t-inset)";
}