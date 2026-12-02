"use client";

import React, { useState } from "react";
import type {
  ListActiveParty,
  ListCompositionSegment,
  ListSubTab,
  ListSummaryData,
} from "./types";
import {
  CompsTable,
  DealRadarTable,
  EventsTable,
  InsightRows,
  NewsRows,
  Lk,
  Flag,
} from "./ListFeedTabs";

type Props = {
  data: ListSummaryData;
  entityCount: number;
  compositionLoading?: boolean;
  onGo: (tab: ListSubTab) => void;
};

function GoLink({ tab, onGo, children }: { tab: ListSubTab; onGo: Props["onGo"]; children: React.ReactNode }) {
  return (
    <a
      href="#"
      onClick={(e) => {
        e.preventDefault();
        onGo(tab);
      }}
    >
      {children}
    </a>
  );
}

function CompositionBlock({ title, segments }: { title: string; segments: ListCompositionSegment[] }) {
  const total = segments.reduce((s, x) => s + x.count, 0);
  if (total === 0) return null;
  return (
    <div>
      <h5>{title}</h5>
      <div className="sbar">
        {segments.map((s) => (
          <span key={s.label} style={{ flex: s.count, background: s.color }} />
        ))}
      </div>
      <div className="lg">
        {segments.map((s) => (
          <span key={s.label}>
            <i style={{ background: s.color }} />
            {s.label} <b>{s.count}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

function PartyRows({ parties, loading }: { parties: ListActiveParty[]; loading?: boolean }) {
  if (parties.length === 0) return <div className="empty">{loading ? "Loading…" : "Nothing to show yet."}</div>;
  return (
    <>
      {parties.map((p, i) => (
        <div className="tp" key={p.name}>
          <em>{i + 1}</em>
          <div>
            <Lk href={p.href}>{p.name}</Lk>
            <Flag iso2={p.iso2} />
            <small>{p.detail}</small>
          </div>
          <b>{p.countLabel}</b>
        </div>
      ))}
    </>
  );
}

export function ListSummaryTab({ data, entityCount, compositionLoading, onGo }: Props) {
  const [partyView, setPartyView] = useState<"inv" | "adv">("inv");
  const { changes } = data;

  return (
    <div className="cols">
      <div className="col">
        {/* What changed */}
        <div className="card">
          <div className="ch">
            <h3>What changed</h3>
            <div className="r">
              <span className="s">{changes.windowLabel}</span>
            </div>
          </div>
          <div className="kp">
            <div><b className="p">+{changes.added}</b><span>Entities added</span></div>
            <div><b className="n">−{changes.removed}</b><span>{changes.removed === 1 ? "Entity removed" : "Entities removed"}</span></div>
            <div><b>{changes.events}</b><span>Corporate Events</span></div>
            <div><b>{changes.news}</b><span>News articles</span></div>
          </div>
          {changes.items.length === 0 ? (
            <div className="empty">No changes in this period.</div>
          ) : (
            changes.items.map((c, i) => (
              <div className="chg" key={`${c.entityName}-${i}`}>
                <span className={`sg ${c.kind === "added" ? "a" : "d"}`} aria-label={c.kind === "added" ? "Added" : "Removed"}>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    {c.kind === "added" && <path d="M6 1.5v9" />}
                    <path d="M1.5 6h9" />
                  </svg>
                </span>
                <div>
                  <h4>
                    <Lk href={c.entityHref}>{c.entityName}</Lk>
                    <Flag iso2={c.entityIso2} />
                    {c.entityMeta && <small>{c.entityMeta}</small>}
                  </h4>
                  <p>
                    {c.field && (
                      <>
                        {c.field}
                        {c.from && c.to && (
                          <>
                            {" "}
                            <s>{c.from}</s> → <b>{c.to}</b>
                          </>
                        )}
                        {c.note ? ". " : ""}
                      </>
                    )}
                    {c.note}
                  </p>
                </div>
                <span className="d">{c.dateLabel}</span>
              </div>
            ))
          )}
          <div className="cf">
            Removals only apply to filter-matched entities. Manually added entities stay until you remove them.
            <GoLink tab="entities" onGo={onGo}>See all entities →</GoLink>
          </div>
        </div>

        <div className="pair2">
          {/* News */}
          <div className="card">
            <div className="ch">
              <h3>News</h3>
              <div className="r"><span className="s">{data.news.total} articles</span></div>
            </div>
            <NewsRows items={data.news.items.slice(0, 4)} loading={data.news.loading} />
            <div className="cf">
              <span>Showing {Math.min(4, data.news.items.length)} of {data.news.total}</span>
              <GoLink tab="news" onGo={onGo}>View all news</GoLink>
            </div>
          </div>

          {/* Insights */}
          <div className="card">
            <div className="ch"><h3>Recent Insights &amp; Analysis</h3></div>
            <InsightRows items={data.insights.items.slice(0, 2)} loading={data.insights.loading} />
            <div className="cf">
              <span>Showing {Math.min(2, data.insights.items.length)} of {data.insights.total}</span>
              <GoLink tab="insights" onGo={onGo}>Browse all {data.insights.total} →</GoLink>
            </div>
          </div>
        </div>

        {/* Corporate events */}
        <div className="card">
          <div className="ch">
            <h3>Corporate Events</h3>
            <div className="r"><span className="s">{data.events.total} events · {data.events.windowLabel}</span></div>
          </div>
          <EventsTable items={data.events.items.slice(0, 3)} loading={data.events.loading} />
          <div className="cf">
            <span>Showing {Math.min(3, data.events.items.length)} of {data.events.total}</span>
            <GoLink tab="events" onGo={onGo}>All list events →</GoLink>
          </div>
        </div>

        <div className="pair2 row3">
          <div className="card c3">
            <div className="ch">
              <h3>Deal Radar</h3>
              <div className="r"><GoLink tab="dealRadar" onGo={onGo}>View all →</GoLink></div>
            </div>
            <div className="sc"><DealRadarTable items={data.dealRadar.items} loading={data.dealRadar.loading} /></div>
          </div>
          <div className="card c3">
            <div className="ch">
              <h3>Transaction comps</h3>
              <div className="r"><GoLink tab="comps" onGo={onGo}>View all →</GoLink></div>
            </div>
            <div className="sc"><CompsTable items={data.comps.items.slice(0, 6)} currencySymbol={data.comps.currencySymbol} loading={data.comps.loading} /></div>
          </div>
        </div>
      </div>

      <div className="col">
        {/* Composition */}
        <div className="card">
          <div className="ch">
            <h3>List composition</h3>
            <div className="r"><span className="s">{entityCount} entities</span></div>
          </div>
          {data.composition.entityType.length +
            data.composition.ownership.length +
            data.composition.secondarySectors.length ===
          0 ? (
            <div className="empty">{compositionLoading ? "Loading…" : "No composition data for this list yet."}</div>
          ) : (
            <div className="cmp">
              <CompositionBlock title="Entity type" segments={data.composition.entityType} />
              <CompositionBlock title="Company ownership" segments={data.composition.ownership} />
              <CompositionBlock title="Top secondary sectors" segments={data.composition.secondarySectors} />
            </div>
          )}
        </div>

        {/* Most active */}
        <div className="card">
          <div className="ch">
            <h3>Most active across this list</h3>
            <div className="r">
              <div className="seg">
                <button type="button" className={partyView === "inv" ? "on" : ""} onClick={() => setPartyView("inv")}>Investors</button>
                <button type="button" className={partyView === "adv" ? "on" : ""} onClick={() => setPartyView("adv")}>Advisors</button>
              </div>
            </div>
          </div>
          <PartyRows parties={partyView === "inv" ? data.mostActive.investors : data.mostActive.advisors} loading={data.mostActive.loading} />
        </div>
      </div>
    </div>
  );
}
