import React from "react";
import { T } from "./primitives";
import {
  DATA_TYPE_BADGE_FALLBACK_COLOR,
  DEFENSIBILITY_TAG_COLORS,
  dataTypeBadgeBackground,
  normalizeDefensibility,
} from "@/lib/companyDataType";

/**
 * "<High|Medium|Low> defensibility" tag. Shared by the Moat Type card and the
 * Companies table Moat score column so label and colour always match.
 * `color` overrides the default colour map (the card passes the API colour).
 */
export function DefensibilityTag({
  defensibility,
  color,
  style,
}: {
  defensibility: string;
  color?: string | null;
  style?: React.CSSProperties;
}) {
  const level = normalizeDefensibility(defensibility);
  const dot =
    color?.trim() ||
    (level ? DEFENSIBILITY_TAG_COLORS[level] : DATA_TYPE_BADGE_FALLBACK_COLOR);
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 8px",
        borderRadius: 6,
        background: dataTypeBadgeBackground(dot),
        fontFamily: T.sans,
        fontSize: 11,
        fontWeight: 600,
        color: dot,
        lineHeight: 1.3,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {level ? `${level} defensibility` : defensibility}
    </span>
  );
}
