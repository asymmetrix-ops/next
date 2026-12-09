"use client";

import React, { useRef, useState } from "react";
import { DescriptionCard } from "@/components/redesign/DescriptionCard";
import { LinkPanel, LinkedH, KV, Pill, T, overviewBodyPadding } from "@/components/redesign/primitives";
import { CorporateEventInsightsPanel } from "@/components/corporate-events/CorporateEventInsightsPanel";
import {
  CorporateEventTransactionsPanel,
  type CorporateEventTransactionRow,
} from "@/components/corporate-events/CorporateEventTransactionsPanel";
import { CorporateEventPartyLink } from "@/components/corporate-events/CorporateEventPartyLink";
import { resolveCompanyLogoSrc } from "@/lib/companyLogo";
import { COUNTRY_FLAG_INLINE_SIZE_PX } from "@/lib/dealRadar";
import { ENTITY_TONES, tagColourStyle } from "@/lib/tagColors";
import { isLeadershipDealType, leadershipSubTypeShows } from "@/lib/leadershipChange";
import type { ContentArticle } from "@/types/insightsAnalysis";
import type {
  LeadershipChangeCompany,
  LeadershipChangeDetail,
  LeadershipChangeRole,
} from "@/types/corporateEvents";

const RECENT_TRANSACTIONS = 3;
const RECENT_INSIGHTS = 2;
const LAST_ROLES = 3;
const LINK_STYLE: React.CSSProperties = { color: "rgb(var(--palette-text-blue-600))", textDecoration: "underline" };
const FLAG_SIZE = COUNTRY_FLAG_INLINE_SIZE_PX * 1.5;

type Props = {
  leadership: LeadershipChangeDetail;
  /** Event description (AI description), shown when the block has none of its own. */
  fallbackDescription?: string;
  primarySectorIds: number[];
  /** Latest I&A pieces in the primary sectors of the companies joined or left. */
  sectorInsights: ContentArticle[];
  /** Recent corporate events in the same primary sectors. */
  sectorTransactions: CorporateEventTransactionRow[];
  formatDate: (value: string) => string;
};

const text = (v: string | null | undefined) => (typeof v === "string" ? v.trim() : "");

function CompanyLogo({ company }: { company: LeadershipChangeCompany }) {
  const src = resolveCompanyLogoSrc(company.logo ?? undefined);
  const box: React.CSSProperties = {
    width: 32,
    height: 32,
    borderRadius: 8,
    border: `1px solid ${T.divider}`,
    flexShrink: 0,
  };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="logo-tile" src={src} alt={`${company.name} logo`} style={{ ...box, objectFit: "contain" }} />;
  }
  return (
    <div style={{ ...box, background: T.inset, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 600, color: T.muted }}>
      {company.name.charAt(0).toUpperCase()}
    </div>
  );
}

function companyHref(company: LeadershipChangeCompany): string | undefined {
  return company.is_data_analytics === false ? undefined : `/company/${company.id}`;
}

function CompanyLine({ company }: { company: LeadershipChangeCompany }) {
  return (
    <CorporateEventPartyLink
      name={company.name}
      href={companyHref(company)}
      hqIso2={company.hq_iso2 ?? null}
      linkStyle={LINK_STYLE}
      flagSize={FLAG_SIZE}
    />
  );
}

function rolePeriod(r: LeadershipChangeRole): string {
  const year = (v?: string | null) => (v ? String(new Date(v).getFullYear()) : "");
  const start = year(r.start_date);
  const end = r.is_current ? "present" : year(r.end_date);
  return [start, end].filter(Boolean).join(" – ");
}

function OverviewCard({ leadership, formatDate }: { leadership: LeadershipChangeDetail; formatDate: (v: string) => string }) {
  const show = leadershipSubTypeShows(leadership.sub_type);
  const rows: { k: string; v: React.ReactNode }[] = [];
  if (text(leadership.sub_type)) {
    rows.push({ k: "Type", v: <Pill style={tagColourStyle(ENTITY_TONES.sector)}>{leadership.sub_type}</Pill> });
  }
  if (text(leadership.announcement_date)) rows.push({ k: "Announced", v: formatDate(leadership.announcement_date!) });
  if (text(leadership.effective_date)) rows.push({ k: "Effective", v: formatDate(leadership.effective_date!) });
  if (show.joined && text(leadership.role_joined)) rows.push({ k: "New role", v: leadership.role_joined });
  if (show.left && text(leadership.role_left)) rows.push({ k: "Previous role", v: leadership.role_left });
  if (leadership.is_interim) rows.push({ k: "Interim", v: <Pill tone="neutral">Interim</Pill> });
  if (text(leadership.departure_reason)) rows.push({ k: "Reason", v: leadership.departure_reason });
  // Companies in order of importance: joined first, then left; none if neither is known.
  if (leadership.company_joined) rows.push({ k: "Company joined", v: <CompanyLine company={leadership.company_joined} /> });
  if (leadership.company_left) rows.push({ k: "Company left", v: <CompanyLine company={leadership.company_left} /> });
  if (rows.length === 0) return null;
  return (
    <LinkPanel>
      <LinkedH>Overview</LinkedH>
      <div style={{ padding: overviewBodyPadding }}>
        {rows.map((r, i) => (
          <KV key={r.k} k={r.k} v={r.v} last={i === rows.length - 1} />
        ))}
      </div>
    </LinkPanel>
  );
}

function IndividualCard({ leadership }: { leadership: LeadershipChangeDetail }) {
  const name = text(leadership.person_name);
  if (!name) return null;
  const show = leadershipSubTypeShows(leadership.sub_type);
  const roles = (leadership.individual_last_roles ?? []).slice(0, LAST_ROLES);
  const rows: { k: string; v: React.ReactNode }[] = [];
  if (show.joined && text(leadership.role_joined)) rows.push({ k: "New role", v: leadership.role_joined });
  if (show.left && text(leadership.role_left)) rows.push({ k: "Previous role", v: leadership.role_left });
  return (
    <LinkPanel>
      <LinkedH>Individual</LinkedH>
      <div style={{ padding: overviewBodyPadding }}>
        <div style={{ padding: "8px 0 6px", fontSize: 15, fontWeight: 600, color: T.ink }}>
          {leadership.individual_id ? (
            <a href={`/individual/${leadership.individual_id}`} style={LINK_STYLE}>
              {name}
            </a>
          ) : (
            name
          )}
        </div>
        {rows.map((r, i) => (
          <KV key={r.k} k={r.k} v={r.v} last={i === rows.length - 1 && roles.length === 0} />
        ))}
        {roles.length > 0 ? (
          <div style={{ paddingTop: 8 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: T.muted, paddingBottom: 4 }}>
              Last {roles.length === 1 ? "role" : `${roles.length} roles`}
            </div>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
              {roles.map((r, i) => (
                <li key={`${r.role}-${i}`} style={{ fontSize: 13, lineHeight: 1.45, color: T.ink }}>
                  <span style={{ fontWeight: 600 }}>{r.role}</span>
                  {text(r.company_name) ? (
                    <>
                      {" · "}
                      {r.company_id ? (
                        <a href={`/company/${r.company_id}`} style={LINK_STYLE}>
                          {r.company_name}
                        </a>
                      ) : (
                        r.company_name
                      )}
                    </>
                  ) : null}
                  {rolePeriod(r) ? <span style={{ color: T.muted }}> · {rolePeriod(r)}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </LinkPanel>
  );
}

function CompanyTile({ label, company }: { label: string; company: LeadershipChangeCompany }) {
  return (
    <div style={{ flex: "1 1 220px", minWidth: 0, display: "flex", flexDirection: "column", gap: 8, padding: "10px 14px 14px" }}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: T.muted }}>{label}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        <CompanyLogo company={company} />
        <div style={{ minWidth: 0, fontSize: 14, fontWeight: 600 }}>
          <CompanyLine company={company} />
        </div>
      </div>
      {text(company.sector) ? (
        <div>
          <Pill style={tagColourStyle(ENTITY_TONES.sector)}>{company.sector}</Pill>
        </div>
      ) : null}
      {text(company.ownership) ? <div style={{ fontSize: 12.5, color: T.muted }}>{company.ownership}</div> : null}
    </div>
  );
}

function CounterpartiesCard({ leadership }: { leadership: LeadershipChangeDetail }) {
  const left = leadership.company_left;
  const joined = leadership.company_joined;
  if (!left && !joined) return null;
  const count = [left, joined].filter(Boolean).length;
  return (
    <LinkPanel>
      <LinkedH right={`${count} part${count === 1 ? "y" : "ies"}`}>Counterparties</LinkedH>
      <div style={{ display: "flex", flexWrap: "wrap" }}>
        {left ? <CompanyTile label="Company left" company={left} /> : null}
        {joined ? <CompanyTile label="Company joined" company={joined} /> : null}
      </div>
    </LinkPanel>
  );
}

export function LeadershipChangeProfile({
  leadership,
  fallbackDescription,
  primarySectorIds,
  sectorInsights,
  sectorTransactions,
  formatDate,
}: Props) {
  const descriptionRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);

  const description = text(leadership.description) || text(fallbackDescription);
  const transactions = sectorTransactions
    .filter((t) => !isLeadershipDealType(t.dealType))
    .slice(0, RECENT_TRANSACTIONS);
  const insights = sectorInsights.slice(0, RECENT_INSIGHTS);

  // These return null when they have nothing to show, so empty cards are never drawn.
  const overview = OverviewCard({ leadership, formatDate });
  const individual = IndividualCard({ leadership });
  const counterparties = CounterpartiesCard({ leadership });

  // Only populated cards are drawn; they hug their content (no stretching to row height).
  const cards = ([
    { key: "overview", node: overview, pair: "a" },
    {
      key: "description",
      node: description ? (
        <DescriptionCard text={description} expanded={expanded} onToggleExpand={() => setExpanded((p) => !p)} contentRef={descriptionRef} />
      ) : null,
      pair: "a",
    },
    { key: "individual", node: individual, pair: "b" },
    { key: "counterparties", node: counterparties, pair: "b" },
    {
      key: "insights",
      node:
        insights.length > 0 ? (
          <CorporateEventInsightsPanel eventInsights={[]} sectorInsights={insights} primarySectorIds={primarySectorIds} />
        ) : null,
      pair: "c",
    },
    {
      key: "transactions",
      node:
        transactions.length > 0 ? (
          <LinkPanel>
            <CorporateEventTransactionsPanel title="Recent Sector Transactions" rows={transactions} maxInitial={RECENT_TRANSACTIONS} />
          </LinkPanel>
        ) : null,
      pair: "c",
    },
  ] as { key: string; node: React.ReactNode; pair: "a" | "b" | "c" }[]).filter((c) => c.node !== null);

  const css = `
    .lc-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 12px; align-items: start; max-width: 100%; }
    .lc-grid > * { min-width: 0; }
    @media (max-width: 768px) { .lc-grid { grid-template-columns: 1fr; } .lc-grid > * { grid-column: 1 / -1 !important; } }
  `;

  const spanFor = (index: number): string => {
    const card = cards[index];
    const mates = cards.filter((c) => c.pair === card.pair);
    if (mates.length === 1) return "1 / -1";
    // Two cards share a row: first is the narrower one for the overview / individual pairs.
    const isFirst = mates[0].key === card.key;
    if (card.pair === "c") return isFirst ? "1 / span 3" : "4 / span 3";
    return isFirst ? "1 / span 2" : "3 / span 4";
  };

  return (
    <div style={{ width: "100%", padding: 18 }}>
      <style>{css}</style>
      <div className="lc-grid">
        {cards.map((c, i) => (
          <div key={c.key} style={{ gridColumn: spanFor(i) }}>
            {c.node}
          </div>
        ))}
      </div>
    </div>
  );
}
