import React from "react";
import { DataSourceTag } from "@/components/tags/DataSourceTag";
import { DEAL_TYPE_TONE } from "@/lib/tagColors";

export type SourceTagValue = "Public" | "Proprietary";
export type DealTerm = "Structure" | "Earnout";

export const DEAL_TERM_TOOLTIPS: Record<DealTerm, string> = {
  Structure: "Deal includes structure",
  Earnout: "Deal includes earnout or deferred compensation agreement",
};

/** Proprietary = blue, Public = grey (the Financials-tab tag). Null renders nothing. */
export function SourceTag({ source_tag }: { source_tag?: string | null }) {
  return <DataSourceTag label={source_tag} />;
}

/** Link icon with a hover list of the source URLs. Hidden when there are none. */
export function SourceLinks({ source_urls }: { source_urls?: string[] | null }) {
  const urls = (source_urls ?? []).filter(Boolean);
  if (urls.length === 0) return null;
  return (
    <span className="relative inline-block group align-middle">
      <span
        aria-label={`${urls.length} source link${urls.length > 1 ? "s" : ""}`}
        className="inline-flex items-center cursor-pointer"
        style={{ color: "var(--t-muted)" }}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
          <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
        </svg>
      </span>
      <span
        className="hidden group-hover:flex group-focus-within:flex flex-col gap-1 absolute left-0 top-full z-20 pt-1"
      >
        <span
          className="flex flex-col gap-1 rounded-md border bg-white p-2 shadow-md"
          style={{ borderColor: "var(--c-line-dde2e8)", maxWidth: 320 }}
        >
          {urls.map((u) => (
            <a
              key={u}
              href={u}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-blue-700 hover:underline truncate"
              style={{ maxWidth: 300 }}
            >
              {u}
            </a>
          ))}
        </span>
      </span>
    </span>
  );
}

/** Structure / Earnout tags with tooltips. Notes are never shown to clients. */
export function DealTermsTags({ deal_terms }: { deal_terms?: string[] | null }) {
  const terms = (deal_terms ?? []).filter((t): t is DealTerm => t === "Structure" || t === "Earnout");
  if (terms.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {terms.map((t) => (
        <span
          key={t}
          title={DEAL_TERM_TOOLTIPS[t]}
          className="inline-block rounded-full border text-[11px] font-medium px-2 py-0.5"
          style={{ backgroundColor: DEAL_TYPE_TONE.fill, color: DEAL_TYPE_TONE.text, borderColor: DEAL_TYPE_TONE.border }}
        >
          {t}
        </span>
      ))}
    </span>
  );
}
