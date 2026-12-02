"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { resolveCompanyLogoSrc } from "@/lib/companyLogo";
import { CountryFlagImg } from "@/components/corporate-events/CorporateEventPartyLink";
import type {
  ListCompItem,
  ListDealRadarItem,
  ListEventItem,
  ListInsightItem,
  ListNewsItem,
  ListSummaryData,
} from "./types";

/** Country flag shown right after a company name (renders nothing without an ISO2). */
export function Flag({ iso2 }: { iso2?: string | null }) {
  return iso2 ? <CountryFlagImg iso2={iso2} /> : null;
}

/** Link when an href is known, otherwise styled text (no dead anchors). */
export function Lk({ href, children }: { href?: string; children: React.ReactNode }) {
  if (href) return <Link href={href}>{children}</Link>;
  return <span style={{ fontWeight: 700, color: "var(--lp-blue-600)" }}>{children}</span>;
}

const NEWS_TONE: Record<ListNewsItem["tone"], string> = {
  sale: "sp",
  appointment: "ap",
  fundraise: "fr",
  sector: "sc",
};
const INSIGHT_TONE: Record<ListInsightItem["tone"], string> = {
  deal: "dp",
  company: "ca",
  sector: "sa",
};
const EVENT_TONE: Record<ListEventItem["tone"], string> = { acq: "acq", inv: "inv", pt: "pt" };

function Empty({ loading, children }: { loading?: boolean; children: React.ReactNode }) {
  return <div className="empty">{loading ? "Loading…" : children}</div>;
}

export function NewsRows({ items, loading }: { items: ListNewsItem[]; loading?: boolean }) {
  if (items.length === 0) return <Empty loading={loading}>No news for this list yet.</Empty>;
  return (
    <>
      {items.map((n) => (
        <div className="ni" key={n.id}>
          <div className="fm">
            <span className={`nt ${NEWS_TONE[n.tone]}`}>{n.category}</span>
            <span>{n.dateLabel}</span>
            <span className="why">
              · {n.relation} <Lk href={n.entityHref}>{n.entityName}</Lk>
              <Flag iso2={n.entityIso2} />
            </span>
          </div>
          <h4>{n.href ? <Link href={n.href} style={{ color: "inherit" }}>{n.title}</Link> : n.title}</h4>
        </div>
      ))}
    </>
  );
}

export function InsightRows({ items, loading }: { items: ListInsightItem[]; loading?: boolean }) {
  if (items.length === 0) return <Empty loading={loading}>No insights for this list yet.</Empty>;
  return (
    <>
      {items.map((i) => (
        <div className="iaf" key={i.id}>
          <div>
            <span className={`it ${INSIGHT_TONE[i.tone]}`}>{i.type}</span>
            <div className="d">{i.dateLabel}</div>
          </div>
          <div>
            <h4>{i.title}</h4>
            <p>{i.summary}</p>
            <div className="ac">
              {i.href ? <Link href={i.href}>Open report →</Link> : <span style={{ color: "var(--lp-blue-600)" }}>Open report →</span>}
            </div>
          </div>
        </div>
      ))}
    </>
  );
}

export function EventsTable({ items, loading }: { items: ListEventItem[]; loading?: boolean }) {
  if (items.length === 0) return <Empty loading={loading}>No corporate events for this list yet.</Empty>;
  return (
    <div className="tw2">
      <table>
        <thead>
          <tr>
            <th>Event</th>
            <th>Type</th>
            <th>Parties</th>
            <th style={{ textAlign: "right" }}>Deal value</th>
          </tr>
        </thead>
        <tbody>
          {items.map((e) => (
            <tr key={e.id}>
              <td className="t">
                {e.href ? <Link href={e.href}>{e.title}</Link> : <a style={{ cursor: "default" }}>{e.title}</a>}
                <small>{e.dateLabel}</small>
              </td>
              <td><span className={`dt ${EVENT_TONE[e.tone]}`}>{e.type}</span></td>
              <td>
                {e.parties.map((p, idx) => (
                  <React.Fragment key={`${p.role}-${p.name}`}>
                    {idx > 0 && <br />}
                    {p.role} <Lk href={p.href}>{p.name}</Lk>
                    <Flag iso2={p.iso2} />
                  </React.Fragment>
                ))}
              </td>
              <td className="r num">{e.dealValue}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DealRadarTable({ items, loading }: { items: ListDealRadarItem[]; loading?: boolean }) {
  if (items.length === 0) return <Empty loading={loading}>No Deal Radar entries for this list yet.</Empty>;
  return (
    <table className="t3">
      <thead>
        <tr>
          <th>Company</th>
          <th className="c">Sector</th>
          <th className="c">Stage</th>
        </tr>
      </thead>
      <tbody>
        {items.map((d) => (
          <tr key={d.id}>
            <td>{d.href ? <Link className="co" href={d.href}>{d.company}</Link> : <span className="co" style={{ fontWeight: 700, color: "var(--lp-blue-600)" }}>{d.company}</span>}<Flag iso2={d.iso2} /></td>
            <td className="c">
              <div className="secs">
                {d.sectors.map((s) => (
                  <span key={s} style={{ color: "var(--lp-blue-600)" }}>{s}</span>
                ))}
              </div>
            </td>
            <td className="c">
              <span className={`stg ${d.stageTone === "reported" ? "rep" : "a18"}`}>{d.stage}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Basis({ value, basis }: { value: string | null; basis?: string }) {
  if (!value) return <>—</>;
  return (
    <>
      {value}
      {basis && <span className="bs">{basis}</span>}
    </>
  );
}

function CompLogo({ comp }: { comp: ListCompItem }) {
  const src = resolveCompanyLogoSrc(comp.logo);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className="lg3"
        src={src}
        alt=""
        onError={() => setFailed(true)}
        style={{ objectFit: "contain", background: "#fff", border: "1px solid var(--lp-line)" }}
      />
    );
  }
  return <span className="lg3" style={{ background: comp.logoColor }}>{comp.logoText}</span>;
}

export function CompsTable({
  items,
  currencySymbol = "£",
  loading,
}: {
  items: ListCompItem[];
  currencySymbol?: string;
  loading?: boolean;
}) {
  if (items.length === 0) return <Empty loading={loading}>No transaction comps for this list yet.</Empty>;
  return (
    <table className="t3">
      <thead>
        <tr>
          <th>Target</th>
          <th className="n">EV ({currencySymbol}M)</th>
          <th className="n">EV / Rev</th>
          <th className="n">EV / EBITDA</th>
        </tr>
      </thead>
      <tbody>
        {items.map((c) => (
          <tr key={c.id}>
            <td>
              <div className="tg3">
                <CompLogo comp={c} />
                <div>
                  {c.href ? <Link className="co" href={c.href}>{c.target}</Link> : <span className="co" style={{ fontWeight: 700, color: "var(--lp-blue-600)" }}>{c.target}</span>}
                  <Flag iso2={c.iso2} />
                  <small>{c.subtitle}</small>
                </div>
              </div>
            </td>
            <td className="n num">{c.evGbpM == null ? "—" : c.evGbpM.toLocaleString("en-GB")}</td>
            <td className="n num"><Basis value={c.evRevenue} basis={c.evRevenueBasis} /></td>
            <td className="n num"><Basis value={c.evEbitda} basis={c.evEbitdaBasis} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ---------------------------------------------------------------------------
// Full sub-tab pages (News, Insights & Analysis, Deal Radar, Events, Comps)
// ---------------------------------------------------------------------------

function PageCard({ title, meta, children }: { title: string; meta?: string; children: React.ReactNode }) {
  return (
    <div className="card">
      <div className="ch">
        <h3>{title}</h3>
        {meta && (
          <div className="r"><span className="s">{meta}</span></div>
        )}
      </div>
      {children}
    </div>
  );
}

export function ListNewsTab({ data }: { data: ListSummaryData }) {
  return (
    <PageCard title="News" meta={`${data.news.total} articles`}>
      <NewsRows items={data.news.items} loading={data.news.loading} />
    </PageCard>
  );
}

export function ListInsightsTab({ data }: { data: ListSummaryData }) {
  return (
    <PageCard title="Insights & Analysis" meta={`${data.insights.total} reports`}>
      <InsightRows items={data.insights.items} loading={data.insights.loading} />
    </PageCard>
  );
}

export function ListDealRadarTab({ data }: { data: ListSummaryData }) {
  return (
    <PageCard title="Deal Radar" meta={`${data.dealRadar.total} companies`}>
      <DealRadarTable items={data.dealRadar.items} loading={data.dealRadar.loading} />
    </PageCard>
  );
}

export function ListEventsTab({ data }: { data: ListSummaryData }) {
  return (
    <PageCard title="Corporate Events" meta={`${data.events.total} events · ${data.events.windowLabel}`}>
      <EventsTable items={data.events.items} loading={data.events.loading} />
    </PageCard>
  );
}

export function ListCompsTab({ data }: { data: ListSummaryData }) {
  return (
    <PageCard title="Transaction comps" meta={`${data.comps.total} transactions`}>
      <CompsTable items={data.comps.items} currencySymbol={data.comps.currencySymbol} loading={data.comps.loading} />
    </PageCard>
  );
}
