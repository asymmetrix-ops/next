import React from "react";
import { DEAL_TYPE_TONE, type TagTone } from "@/lib/tagColors";

/** Proprietary = blue, Public = grey, Estimate = amber. Chosen by label, case-insensitive. */
const SOURCE_TONES: Record<string, TagTone> = {
  proprietary: { text: "var(--c-fg-0b4f9e)", fill: "var(--c-bg-e6f0fc)", border: "var(--c-line-c5dbf6)" },
  public: DEAL_TYPE_TONE,
  estimate: { text: "var(--c-fg-8a5a00)", fill: "var(--c-bg-fff4dc)", border: "var(--c-line-f3e0b0)" },
};

/** A label that is not in the table gets the neutral grey. */
export function dataSourceTone(label: string): TagTone {
  return SOURCE_TONES[label.trim().toLowerCase()] ?? DEAL_TYPE_TONE;
}

/** Small pill beside a figure. The text is exactly the label the API returned; null/empty renders nothing. */
export function DataSourceTag({
  label,
  compact = false,
}: {
  label: string | null | undefined;
  /** Tighter pill for narrow table columns. */
  compact?: boolean;
}) {
  const text = label?.trim();
  if (!text) return null;
  const tone = dataSourceTone(text);
  return (
    <span
      className={`inline-block shrink-0 whitespace-nowrap rounded-full border font-medium ${compact ? "text-[10px] px-1.5 py-px" : "text-[11px] px-2 py-0.5"}`}
      style={{ backgroundColor: tone.fill, color: tone.text, borderColor: tone.border }}
    >
      {text}
    </span>
  );
}
