"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { resolveCompanyLogoSrc } from "@/lib/companyLogo";
import { CountryFlagImg, NonDaTag } from "@/components/corporate-events/CorporateEventPartyLink";
import { COUNTRY_FLAG_INLINE_SIZE_PX } from "@/lib/dealRadar";
import {
  profileTableCellStyle,
  tableColHeaderBarStyle,
  tableColHeaderStyle,
  T,
} from "@/components/redesign/primitives";

export type CorporateEventCounterpartyRow = {
  id: number;
  name: string;
  role: string;
  logo?: string;
  href?: string;
  isDataAnalytics?: boolean;
  hqIso2?: string | null;
  individuals: Array<{ id: number; name: string }>;
};

type Props = {
  counterparties: CorporateEventCounterpartyRow[];
};

const ROW_GRID = "minmax(0, 36%) minmax(0, 22%) minmax(0, 42%)";
const COL_GAP = 2;
const ROW_PAD = "6px 10px";
const ENTITY_FLAG_SIZE_PX = COUNTRY_FLAG_INLINE_SIZE_PX * 1.5;

function PartyLogo({ logo, name }: { logo?: string; name: string }) {
  const src = resolveCompanyLogoSrc(logo);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="logo-tile"
        src={src}
        alt={`${name} logo`}
        width={18}
        height={18}
        style={{
          objectFit: "contain",
          borderRadius: "50%",
          border: `1px solid ${T.divider}`,
          flexShrink: 0,
        }}
      />
    );
  }
  return (
    <div
      style={{
        width: 18,
        height: 18,
        backgroundColor: T.inset,
        borderRadius: "50%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 10,
        fontWeight: 600,
        color: T.muted,
        border: `1px solid ${T.divider}`,
        flexShrink: 0,
      }}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

export function CorporateEventCounterpartiesPanel({ counterparties }: Props) {
  const headerRight = useMemo(() => {
    if (counterparties.length === 0) return "";
    return `${counterparties.length} part${counterparties.length === 1 ? "y" : "ies"}`;
  }, [counterparties.length]);

  return (
    <div style={{ fontFamily: T.sans, minWidth: 0, maxWidth: "100%" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 16px 12px",
          borderBottom: `1px solid ${T.hair}`,
        }}
      >
        <div style={{ fontSize: "13.5px", fontWeight: 600, color: T.ink }}>Counterparties</div>
        {headerRight ? (
          <div style={{ fontSize: "11.5px", color: T.muted }}>{headerRight}</div>
        ) : null}
      </div>

      <div style={{ maxWidth: "100%", minWidth: 0, overflow: "hidden" }}>
        <div style={{ width: "100%", ...profileTableCellStyle }}>
          <div
            style={{
              ...tableColHeaderBarStyle,
              gridTemplateColumns: ROW_GRID,
              gap: COL_GAP,
              padding: ROW_PAD,
            }}
          >
            {(["Company", "Type", "Individuals"] as const).map((h) => (
              <div key={h} style={{ ...tableColHeaderStyle, textAlign: "left", fontSize: 10 }}>
                {h}
              </div>
            ))}
          </div>

          {counterparties.length > 0 ? (
            counterparties.map((cp, index) => {
              const last = index === counterparties.length - 1;
              return (
                <div
                  key={cp.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: ROW_GRID,
                    gap: COL_GAP,
                    alignItems: "center",
                    padding: ROW_PAD,
                    borderBottom: last ? "none" : `1px solid ${T.hair}`,
                  }}
                >
                  <div style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 4, overflow: "hidden" }}>
                    <PartyLogo logo={cp.logo} name={cp.name} />
                    {cp.href ? (
                      <Link
                        href={cp.href}
                        prefetch={false}
                        style={{
                          color: T.azure,
                          textDecoration: "underline",
                          fontWeight: 500,
                          fontSize: 12,
                          minWidth: 0,
                          overflow: "hidden",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <span
                          style={{
                            minWidth: 0,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {cp.name}
                        </span>
                        {cp.hqIso2 ? (
                          <CountryFlagImg iso2={cp.hqIso2} size={ENTITY_FLAG_SIZE_PX} />
                        ) : null}
                      </Link>
                    ) : (
                      <span
                        style={{
                          fontSize: 12,
                          minWidth: 0,
                          overflow: "hidden",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <span
                          style={{
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {cp.name}
                        </span>
                        {cp.hqIso2 ? (
                          <CountryFlagImg iso2={cp.hqIso2} size={ENTITY_FLAG_SIZE_PX} />
                        ) : null}
                      </span>
                    )}
                    {cp.isDataAnalytics === false ? <NonDaTag /> : null}
                  </div>
                  <div
                    style={{
                      color: T.body,
                      fontSize: 12,
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {cp.role || "-"}
                  </div>
                  <div style={{ color: T.muted, fontSize: 12, minWidth: 0, lineHeight: 1.35 }}>
                    {cp.individuals.length > 0
                      ? cp.individuals.map((ind, i) => (
                          <span key={ind.id}>
                            <Link
                              href={`/individual/${ind.id}`}
                              prefetch={false}
                              style={{ color: T.azure, textDecoration: "underline" }}
                            >
                              {ind.name}
                            </Link>
                            {i < cp.individuals.length - 1 ? ", " : ""}
                          </span>
                        ))
                      : "-"}
                  </div>
                </div>
              );
            })
          ) : (
            <div style={{ padding: "20px 16px", color: T.muted, fontSize: "12.5px", textAlign: "center" }}>
              No counterparty information available
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
