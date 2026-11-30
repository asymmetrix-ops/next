"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { scaleTime } from "d3-scale";
import { ArrowUpTrayIcon, CheckIcon, FunnelIcon } from "@heroicons/react/24/outline";
import {
  CARD_HEADER_BAR_STYLE,
  CARD_TITLE_STYLE,
  T,
} from "@/components/redesign/primitives";
import { buildCsvContent, downloadCsvContent } from "@/lib/listExport/csv";
import {
  TIMELINE_COLORS,
  fetchAllCompanyEvents,
  type CompanyHeadstats,
  type CompanyTimeline,
  type TimelineCategory,
  type TimelineItem,
  type TimelineTableEvent,
} from "@/lib/companyTimeline";

type Props = {
  companyId: number;
  companyName: string;
  timeline: CompanyTimeline;
  headstats: CompanyHeadstats | null;
};

const MILESTONE_COLOR = "#d97706";

const cardStyle: React.CSSProperties = {
  background: T.panel,
  border: `1px solid ${T.hair}`,
  borderRadius: T.rLg,
  overflow: "hidden",
  minWidth: 0,
};

function ExportBtn({ onClick, label = "Export CSV" }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "6px 10px",
        borderRadius: T.r,
        border: `1px solid ${T.hair}`,
        background: T.panel,
        color: T.body,
        fontFamily: T.sans,
        fontSize: 12.5,
        fontWeight: 500,
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      <ArrowUpTrayIcon width={14} height={14} aria-hidden />
      {label}
    </button>
  );
}

function Segmented<V extends string>({
  value,
  options,
  onChange,
}: {
  value: V;
  options: { id: V; label: string }[];
  onChange: (v: V) => void;
}) {
  return (
    <div
      style={{
        display: "inline-flex",
        border: `1px solid ${T.hair}`,
        borderRadius: T.r,
        overflow: "hidden",
      }}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          style={{
            padding: "6px 12px",
            border: "none",
            background: value === o.id ? T.inset : T.panel,
            color: value === o.id ? T.ink : T.muted,
            fontFamily: T.sans,
            fontSize: 12.5,
            fontWeight: value === o.id ? 700 : 500,
            cursor: "pointer",
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div style={{ ...cardStyle, padding: "14px 16px" }}>
      <div style={{ fontSize: 11.5, fontWeight: 600, color: T.muted, textTransform: "uppercase", letterSpacing: "0.04em" }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color: T.ink, marginTop: 6, lineHeight: 1.2 }}>
        {value ?? "—"}
      </div>
      {sub ? <div style={{ fontSize: 12.5, color: T.muted, marginTop: 4 }}>{sub}</div> : null}
    </div>
  );
}

function relativeFromNow(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days < 1) return "today";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30.44);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.floor(months / 12);
  return `${years} year${years === 1 ? "" : "s"} ago`;
}

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function trunc(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function categoryOfEvent(dealType: string | null): TimelineCategory | null {
  const t = (dealType || "").toLowerCase();
  if (t === "acquisition") return "acquisition";
  if (t === "merger") return "merger";
  if (t === "investment" || t === "debt financing") return "funding";
  return null;
}

// ───────────────────────── Bubble chart ─────────────────────────

type Node = { item: TimelineItem; x: number; r: number; d: number };
type Box = { x0: number; x1: number; d0: number; d1: number };
type Label = { node: Node; level: number; anchorD: number; boxX: number };

const LABEL_H = 30;
const LEVEL_STEP = 36;
const MAX_LEVEL = 3;

const overlaps = (a: Box, b: Box) =>
  a.x0 < b.x1 && a.x1 > b.x0 && a.d0 < b.d1 && a.d1 > b.d0;
const nodeBox = (n: Node): Box => ({ x0: n.x - n.r, x1: n.x + n.r, d0: n.d - n.r, d1: n.d + n.r });

/** Stack overlapping bubbles outwards from the axis, then place as many callouts as fit. */
function layoutLane(
  laneItems: TimelineItem[],
  x: (d: Date) => number,
  radius: (i: TimelineItem) => number,
  labelW: number,
  chartW: number
): { nodes: Node[]; labels: Label[]; extent: number } {
  const nodes: Node[] = [];
  for (const item of [...laneItems].sort((a, b) => a.date.localeCompare(b.date))) {
    const px = x(new Date(item.date));
    const r = radius(item);
    let d = 12 + r;
    for (let guard = 0; guard < 200; guard++) {
      const clash = nodes.find((n) => Math.hypot(n.x - px, n.d - d) < n.r + r + 2);
      if (!clash) break;
      const dx = clash.x - px;
      d = clash.d + Math.sqrt(Math.max(0, (clash.r + r + 2) ** 2 - dx * dx)) + 0.5;
    }
    nodes.push({ item, x: px, r, d });
  }

  const taken: Box[] = [];
  const labels: Label[] = [];
  const order = [...nodes].sort(
    (a, b) => b.r - a.r || a.item.date.localeCompare(b.item.date)
  );
  for (const n of order) {
    const boxX = Math.min(Math.max(n.x - labelW / 2, 0), chartW - labelW);
    for (let level = 0; level <= MAX_LEVEL; level++) {
      const anchorD = n.d + n.r + 8 + level * LEVEL_STEP;
      const box: Box = { x0: boxX, x1: boxX + labelW, d0: anchorD, d1: anchorD + LABEL_H };
      const leader: Box = { x0: n.x - 1, x1: n.x + 1, d0: n.d + n.r, d1: anchorD };
      const blocked =
        taken.some((t) => overlaps(box, t)) ||
        nodes.some((o) => o !== n && (overlaps(box, nodeBox(o)) || overlaps(leader, nodeBox(o))));
      if (!blocked) {
        taken.push(box, leader);
        labels.push({ node: n, level, anchorD, boxX });
        break;
      }
    }
  }
  const extent = Math.max(
    60,
    ...nodes.map((n) => n.d + n.r + 8),
    ...labels.map((l) => l.anchorD + LABEL_H + 8)
  );
  return { nodes, labels, extent };
}

function BubbleChart({
  timeline,
  items,
  others,
  width,
}: {
  timeline: CompanyTimeline;
  items: TimelineItem[];
  /** Events that are not acquisitions / mergers / funding rounds; drawn as small dots on the axis. */
  others: TimelineItem[];
  width: number;
}) {
  const [hover, setHover] = useState<{ item: TimelineItem; x: number; y: number } | null>(null);
  const compact = width < 560;
  const rMax = compact ? 24 : 40;
  const rMin = compact ? 10 : 12;
  const labelW = compact ? 104 : 150;
  const padX = compact ? 16 : 40;
  // Dense timelines get a wider, horizontally scrollable canvas.
  const W = items.length > 12 ? Math.max(width, 1400) : width;

  const dates = [
    ...(timeline.range.start ? [timeline.range.start] : []),
    ...timeline.items.map((i) => i.date),
    ...timeline.milestones.map((m) => m.date),
  ].map((d) => new Date(d));
  const start = new Date(Math.min(...dates.map((d) => d.getTime())));
  start.setMonth(start.getMonth() - 3);
  const end = new Date(timeline.range.end);
  const x = scaleTime().domain([start, end]).range([padX, Math.max(W - padX, padX + 10)]);

  const radius = (i: TimelineItem) =>
    i.size_ratio == null ? rMin : Math.max(rMin, rMax * Math.sqrt(i.size_ratio));

  const above = useMemo(
    () => layoutLane(items.filter((i) => i.lane === "above"), x, radius, labelW, W),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, W, labelW, rMax, rMin, timeline.range.end]
  );
  const below = useMemo(
    () => layoutLane(items.filter((i) => i.lane === "below"), x, radius, labelW, W),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, W, labelW, rMax, rMin, timeline.range.end]
  );

  const TOP = 30;
  const BOTTOM = 26;
  const axisY = TOP + above.extent;
  const H = axisY + below.extent + BOTTOM;
  const yOf = (lane: "above" | "below", d: number) => (lane === "above" ? axisY - d : axisY + d);

  const renderLane = (lane: "above" | "below", L: ReturnType<typeof layoutLane>) => {
    const dir = lane === "above" ? -1 : 1;
    const labelled = new Map(L.labels.map((l) => [l.node.item.id, l]));
    return L.nodes.map((n) => {
      const { item, r } = n;
      const color = TIMELINE_COLORS[item.category];
      const nd = item.value_kind === "undisclosed";
      const cy = yOf(lane, n.d);
      const lab = labelled.get(item.id);
      const inside = r >= 17 && item.value_label.length * 6.2 < r * 2 - 4;
      return (
        <g
          key={item.id}
          onMouseEnter={() => setHover({ item, x: n.x, y: cy })}
          onMouseLeave={() => setHover(null)}
        >
          {lab ? (
            <>
              <line
                x1={n.x}
                x2={n.x}
                y1={cy + dir * r}
                y2={yOf(lane, lab.anchorD)}
                stroke={color}
                strokeOpacity={0.5}
              />
              <text
                x={lab.boxX + labelW / 2}
                y={yOf(lane, lab.anchorD) + (lane === "above" ? -LABEL_H + 12 : 12)}
                textAnchor="middle"
                fontSize={11.5}
                fontWeight={600}
                fill={T.ink}
              >
                {trunc(item.title, compact ? 17 : 25)}
              </text>
              <text
                x={lab.boxX + labelW / 2}
                y={yOf(lane, lab.anchorD) + (lane === "above" ? -LABEL_H + 25 : 25)}
                textAnchor="middle"
                fontSize={10.5}
                fill={T.muted}
              >
                {item.date_display} · {item.value_label}
              </text>
            </>
          ) : null}
          <circle
            cx={n.x}
            cy={cy}
            r={r}
            fill={color}
            fillOpacity={nd ? 0.12 : 0.85}
            stroke={nd ? color : T.panel}
            strokeWidth={nd ? 1.5 : 1}
            strokeDasharray={nd ? "4 3" : undefined}
            style={{ cursor: "default" }}
          />
          {inside ? (
            <text x={n.x} y={cy + 3.5} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#fff" pointerEvents="none">
              {item.value_label}
            </text>
          ) : null}
        </g>
      );
    });
  };

  return (
    <div style={{ position: "relative", width: W }}>
      <svg width={W} height={H} role="img" aria-label="Corporate events timeline" style={{ display: "block" }}>
        {x.ticks(Math.max(2, Math.floor(W / 90))).map((t, i) => (
          <g key={i}>
            <line x1={x(t)} x2={x(t)} y1={TOP - 12} y2={H - BOTTOM} stroke={T.hair} strokeDasharray="2 4" />
            <text x={x(t)} y={H - 8} textAnchor="middle" fontSize={11} fill={T.muted}>
              {t.getFullYear()}
            </text>
          </g>
        ))}
        <line x1={padX} x2={W - padX} y1={axisY} y2={axisY} stroke={T.divider} strokeWidth={1.5} />

        {timeline.milestones.map((m) => {
          const mx = x(new Date(m.date));
          const right = mx > W - 160;
          return (
            <g key={`m${m.id}`}>
              <line x1={mx} x2={mx} y1={TOP - 6} y2={H - BOTTOM} stroke={MILESTONE_COLOR} strokeDasharray="5 4" />
              <text
                x={mx + (right ? -4 : 4)}
                y={TOP - 14}
                fontSize={11}
                fontWeight={600}
                fill={MILESTONE_COLOR}
                textAnchor={right ? "end" : "start"}
              >
                {trunc(`${m.label} · ${m.date_display}`, 30)}
              </text>
            </g>
          );
        })}

        {renderLane("above", above)}
        {renderLane("below", below)}
        {others.map((o) => {
          const ox = x(new Date(o.date));
          return (
            <circle
              key={`o${o.id}`}
              cx={ox}
              cy={axisY}
              r={5}
              fill={T.muted}
              fillOpacity={0.75}
              stroke={T.panel}
              strokeWidth={1}
              onMouseEnter={() => setHover({ item: o, x: ox, y: axisY })}
              onMouseLeave={() => setHover(null)}
            />
          );
        })}
        <text x={padX} y={axisY - 6} fontSize={10.5} fill={T.faint}>M&amp;A</text>
        <text x={padX} y={axisY + 16} fontSize={10.5} fill={T.faint}>Funding</text>
      </svg>

      {hover ? (
        <div
          style={{
            position: "absolute",
            left: Math.min(Math.max(hover.x, 120), W - 120),
            top: Math.max(hover.y - 14, 0),
            transform: "translate(-50%, -100%)",
            background: T.ink,
            color: T.paper,
            padding: "8px 10px",
            borderRadius: 8,
            fontSize: 12,
            lineHeight: 1.45,
            maxWidth: 240,
            pointerEvents: "none",
            zIndex: 5,
          }}
        >
          <div style={{ fontWeight: 700 }}>{hover.item.title}</div>
          <div>{fmtDate(hover.item.date)} · {hover.item.deal_type}</div>
          {hover.item.counterparties.length > 0 ? (
            <div>{hover.item.counterparties.map((c) => c.name).join(", ")}</div>
          ) : null}
          {hover.item.value_label ? (
            <div>
              Value: {hover.item.value_label}
              {hover.item.value_kind === "estimated" ? " (est.)" : ""}
            </div>
          ) : null}
          {hover.item.source_url ? (
            <div>Source: {hover.item.source_url.replace(/^https?:\/\//, "").split("/")[0]}</div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// ───────────────────────── Events table ─────────────────────────

function PartyLinks({ parties }: { parties: { id: number; name: string; path?: string }[] }) {
  if (!parties?.length) return <span style={{ color: T.faint }}>—</span>;
  return (
    <>
      {parties.map((p, i) => (
        <React.Fragment key={`${p.id}-${i}`}>
          {i > 0 ? ", " : null}
          <Link href={p.path || `/company/${p.id}`} style={{ color: T.azure }}>
            {p.name}
          </Link>
        </React.Fragment>
      ))}
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 6, fontSize: 13, color: T.body }}>
      <span style={{ color: T.muted }}>{label}: </span>
      {children}
    </div>
  );
}

const EVENTS_PAGE_SIZE = 10;

const pagerBtn = (disabled: boolean): React.CSSProperties => ({
  padding: "5px 10px",
  borderRadius: T.r,
  border: `1px solid ${T.hair}`,
  background: T.panel,
  color: disabled ? T.faint : T.body,
  fontFamily: T.sans,
  fontSize: 12.5,
  cursor: disabled ? "default" : "pointer",
});

function EventsTable({
  events,
  companyName,
}: {
  events: TimelineTableEvent[] | null;
  companyName: string;
}) {
  const [newestFirst, setNewestFirst] = useState(true);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    const list = [...(events ?? [])];
    list.sort((a, b) => {
      const c = (a.announcement_date || "").localeCompare(b.announcement_date || "");
      return newestFirst ? -c : c;
    });
    return list;
  }, [events, newestFirst]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / EVENTS_PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = sorted.slice((safePage - 1) * EVENTS_PAGE_SIZE, safePage * EVENTS_PAGE_SIZE);

  const exportCsv = () =>
    downloadCsvContent(
      buildCsvContent(
        ["Date", "Type", "Status", "Targets", "Buyers/Investors", "Sellers", "Investment", "EV", "Description"],
        sorted.map((e) => [
          e.announcement_date ?? "",
          e.deal_type ?? "",
          e.deal_status ?? "",
          e.targets.map((p) => p.name).join("; "),
          e.buyers_investors.map((p) => p.name).join("; "),
          e.sellers.map((p) => p.name).join("; "),
          e.investment_display ?? "",
          e.ev_display ?? "",
          e.description ?? "",
        ])
      ),
      `${companyName}_corporate_events`.replace(/\s+/g, "_")
    );

  return (
    <div style={cardStyle}>
      <div style={CARD_HEADER_BAR_STYLE}>
        <span style={CARD_TITLE_STYLE}>
          Corporate Events <span style={{ color: T.muted, fontWeight: 600 }}>{events?.length ?? ""}</span>
        </span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <Segmented
            value={newestFirst ? "new" : "old"}
            onChange={(v) => {
              setNewestFirst(v === "new");
              setPage(1);
            }}
            options={[
              { id: "new", label: "Newest first" },
              { id: "old", label: "Oldest first" },
            ]}
          />
          <ExportBtn onClick={exportCsv} />
        </div>
      </div>
      {events === null ? (
        <div style={{ padding: 16, color: T.muted, fontSize: 13 }}>Loading…</div>
      ) : (
        pageRows.map((e) => {
          const isOpen = open.has(e.id);
          const cat = categoryOfEvent(e.deal_type);
          const color = cat ? TIMELINE_COLORS[cat] : T.muted;
          const counterparties = e.this_company_status === "Target" ? e.buyers_investors : e.targets;
          return (
            <div key={e.id} style={{ borderTop: `1px solid ${T.hair}` }}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() =>
                  setOpen((prev) => {
                    const n = new Set(prev);
                    if (n.has(e.id)) n.delete(e.id);
                    else n.add(e.id);
                    return n;
                  })
                }
                style={{
                  display: "flex",
                  gap: 12,
                  alignItems: "flex-start",
                  width: "100%",
                  textAlign: "left",
                  padding: "12px 14px",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  fontFamily: T.sans,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ width: 120, flexShrink: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{fmtDate(e.announcement_date)}</div>
                  <div style={{ fontSize: 11.5, color: T.muted }}>{relativeFromNow(e.announcement_date)}</div>
                </div>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    color,
                    border: `1px solid ${color}`,
                    borderRadius: 999,
                    padding: "2px 8px",
                    flexShrink: 0,
                  }}
                >
                  {e.deal_type ?? "Event"}
                </span>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ fontSize: 13, color: T.ink, fontWeight: 600 }}>
                    {counterparties.map((p) => p.name).join(", ") || "—"}
                  </div>
                  {e.description ? (
                    <div
                      style={{
                        fontSize: 12.5,
                        color: T.body,
                        marginTop: 2,
                        ...(isOpen
                          ? {}
                          : { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }),
                      }}
                    >
                      {e.description}
                    </div>
                  ) : null}
                </div>
                <span aria-hidden style={{ color: T.muted }}>{isOpen ? "▾" : "▸"}</span>
              </button>
              {isOpen ? (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 16,
                    padding: "4px 14px 16px",
                    background: T.inset,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 12, color: T.muted, margin: "10px 0 6px" }}>PARTIES</div>
                    <Field label="Buyer / Investor"><PartyLinks parties={e.buyers_investors} /></Field>
                    <Field label="Target"><PartyLinks parties={e.targets} /></Field>
                    <Field label="Seller"><PartyLinks parties={e.sellers} /></Field>
                    <Field label="Advisors">{e.advisors_names?.join(", ") || "—"}</Field>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 12, color: T.muted, margin: "10px 0 6px" }}>DEAL DETAIL</div>
                    <Field label="Status">{e.deal_status ?? "—"}</Field>
                    <Field label="Consideration">{e.investment_display ?? "—"}</Field>
                    <Field label="Stake %">—</Field>
                    <Field label="Employees">—</Field>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 12, color: T.muted, margin: "10px 0 6px" }}>VALUATION</div>
                    <Field label="Est. EV">{e.ev_display ?? "—"}</Field>
                    <Field label="Est. Revenue">—</Field>
                    <Field label="Source">
                      {e.target_company?.counterparty_announcement_url ? (
                        <a
                          href={e.target_company.counterparty_announcement_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: T.azure }}
                        >
                          Announcement
                        </a>
                      ) : (
                        "—"
                      )}
                    </Field>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })
      )}
      {events && sorted.length > EVENTS_PAGE_SIZE ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            flexWrap: "wrap",
            padding: "10px 14px",
            borderTop: `1px solid ${T.hair}`,
            fontSize: 12.5,
            color: T.muted,
          }}
        >
          <span>
            Showing {(safePage - 1) * EVENTS_PAGE_SIZE + 1}–
            {Math.min(safePage * EVENTS_PAGE_SIZE, sorted.length)} of {sorted.length}
          </span>
          <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
            <button type="button" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} style={pagerBtn(safePage <= 1)}>
              Previous
            </button>
            Page {safePage} of {pageCount}
            <button type="button" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)} style={pagerBtn(safePage >= pageCount)}>
              Next
            </button>
          </span>
        </div>
      ) : null}
    </div>
  );
}

// ───────────────────────── Section ─────────────────────────

type PillKey = TimelineCategory | "undisclosed" | "other";

export function CompanyCorporateTimeline({ companyId, companyName, timeline, headstats }: Props) {
  const [on, setOn] = useState<Record<PillKey, boolean>>({
    acquisition: true,
    merger: true,
    funding: true,
    undisclosed: true,
    other: true,
  });
  const [view, setView] = useState<"timeline" | "table">("timeline");
  const [hoverPill, setHoverPill] = useState<string | null>(null);
  const [allEvents, setAllEvents] = useState<TimelineTableEvent[] | null>(null);

  useEffect(() => {
    let live = true;
    fetchAllCompanyEvents(companyId).then((e) => live && setAllEvents(e));
    return () => {
      live = false;
    };
  }, [companyId]);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(900);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.max(280, Math.floor(el.clientWidth))));
    ro.observe(el);
    setWidth(Math.max(280, Math.floor(el.clientWidth)));
    return () => ro.disconnect();
  }, [view]);

  const visible = useMemo(
    () =>
      timeline.items.filter(
        (i) => on[i.category] && (on.undisclosed || i.value_kind !== "undisclosed")
      ),
    [timeline.items, on]
  );

  // CSV covers every published event (all types), not just the bubbles on the chart,
  // so it matches the table; chart items add the value fields and chart category.
  const exportChartCsv = () => {
    const byId = new Map(timeline.items.map((i) => [i.id, i]));
    const events = allEvents ?? [];
    const rows: string[][] = events.length
      ? [...events]
          .sort((a, b) => (a.announcement_date || "").localeCompare(b.announcement_date || ""))
          .map((e) => {
            const i = byId.get(e.id);
            return [
              e.announcement_date ?? "",
              e.deal_type ?? "",
              i?.category ?? "",
              i?.title ?? "",
              [...e.targets, ...e.buyers_investors, ...e.sellers].map((p) => p.name).join("; "),
              i?.value_usd_m == null ? "" : String(i.value_usd_m),
              i?.value_label ?? e.investment_display ?? "",
              i?.value_kind ?? "",
              e.ev_display ?? "",
              i?.source_url ?? e.target_company?.counterparty_announcement_url ?? "",
            ];
          })
      : timeline.items.map((i) => [
          i.date,
          i.deal_type,
          i.category,
          i.title,
          i.counterparties.map((c) => c.name).join("; "),
          i.value_usd_m == null ? "" : String(i.value_usd_m),
          i.value_label,
          i.value_kind,
          "",
          i.source_url ?? "",
        ]);
    downloadCsvContent(
      buildCsvContent(
        ["Date", "Type", "Chart category", "Event", "Parties", "Value (USD m)", "Value", "Value basis", "Est. EV", "Source"],
        rows
      ),
      `${companyName}_corporate_events`.replace(/\s+/g, "_")
    );
  };

  // Reconcile the headline total with what the chart can plot.
  const totalEvents = headstats?.corporate_events.total ?? allEvents?.length ?? timeline.items.length;
  const plottedIds = new Set(timeline.items.map((i) => i.id));
  const otherByType = new Map<string, number>();
  for (const e of allEvents ?? []) {
    if (plottedIds.has(e.id)) continue;
    const t = e.deal_type || "Other";
    otherByType.set(t, (otherByType.get(t) ?? 0) + 1);
  }
  const otherCount = Math.max(0, totalEvents - timeline.items.length);
  const otherBreakdown = Array.from(otherByType.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([t, n]) => `${n} ${t}`)
    .join(", ");
  const coverageNote =
    otherCount > 0
      ? `Chart plots ${timeline.items.length} of ${totalEvents} corporate events (acquisitions, mergers and funding rounds). ${otherCount} other event${otherCount === 1 ? "" : "s"}${otherBreakdown ? ` (${otherBreakdown})` : ""} ${otherCount === 1 ? "is" : "are"} not plotted — see the Corporate Events table below.`
      : `All ${totalEvents} corporate events are plotted.`;

  const pills: { key: PillKey; label: string; color: string; dashed?: boolean }[] = [
    { key: "acquisition", label: "Acquisition", color: TIMELINE_COLORS.acquisition },
    { key: "merger", label: "Merger", color: TIMELINE_COLORS.merger },
    { key: "funding", label: "Funding round", color: TIMELINE_COLORS.funding },
    { key: "undisclosed", label: "Value undisclosed", color: T.muted, dashed: true },
    ...(otherCount > 0 ? [{ key: "other" as const, label: "Other events", color: "#64748b" }] : []),
  ];

  // Non-chart event types (rebrands, divestments, …) as dated dots; milestones already draw as lines.
  const milestoneIds = new Set(timeline.milestones.map((m) => m.id));
  const otherDots: TimelineItem[] = on.other
    ? (allEvents ?? [])
        .filter((e) => !plottedIds.has(e.id) && !milestoneIds.has(e.id) && e.announcement_date)
        .map((e) => ({
          id: e.id,
          date: e.announcement_date as string,
          date_display: fmtDate(e.announcement_date),
          deal_type: e.deal_type ?? "Other",
          category: "acquisition" as const,
          lane: "above" as const,
          company_role: "other" as const,
          title: e.deal_type ?? "Other event",
          value_usd_m: null,
          value_label: "",
          value_kind: "undisclosed" as const,
          size_ratio: null,
          counterparties: [...e.targets, ...e.buyers_investors].map((p) => ({ id: p.id, name: p.name, role: "" })),
          source_url: e.target_company?.counterparty_announcement_url ?? null,
        }))
    : [];

  const owner = headstats?.ownership.current_owner;
  const last = headstats?.last_event;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: "16px 0" }}>
      {headstats ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
          <Tile
            label="Corporate events"
            value={headstats.corporate_events.total}
            sub={headstats.corporate_events.breakdown_display}
          />
          <Tile
            label="Capital deployed on M&A"
            value={headstats.capital_deployed.display ?? "—"}
            sub={headstats.capital_deployed.note}
          />
          <Tile
            label="Capital raised"
            value={headstats.capital_raised.display ?? "—"}
            sub={headstats.capital_raised.date_range_display}
          />
          <Tile
            label="Current owner"
            value={
              owner ? (
                <Link href={owner.path} style={{ color: T.ink }}>{owner.name}</Link>
              ) : (
                "—"
              )
            }
            sub={
              owner
                ? [
                    headstats.ownership.ownership_type?.name,
                    owner.majority_since_display ? `since ${owner.majority_since_display}` : null,
                    owner.hold_display,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : null
            }
          />
          <Tile
            label="Last event"
            value={last?.announcement_display ?? "—"}
            sub={last ? `${last.deal_type} · ${last.relative_display}` : null}
          />
        </div>
      ) : null}

      <div style={cardStyle}>
        <div style={CARD_HEADER_BAR_STYLE}>
          <span style={CARD_TITLE_STYLE}>Corporate Timeline</span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { id: "timeline", label: "Timeline" },
                { id: "table", label: "Table" },
              ]}
            />
            <ExportBtn onClick={exportChartCsv} />
          </div>
        </div>

        <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                fontSize: 12,
                fontWeight: 700,
                color: T.muted,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                marginRight: 4,
              }}
            >
              <FunnelIcon width={14} height={14} aria-hidden />
              Filter
            </span>
            {pills.map((p) => {
              const count = p.key === "other" ? otherCount : timeline.counts[p.key];
              const active = on[p.key];
              const hovered = hoverPill === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  role="checkbox"
                  aria-checked={active}
                  title={active ? `Hide ${p.label.toLowerCase()} on the chart` : `Show ${p.label.toLowerCase()} on the chart`}
                  onClick={() => setOn((s) => ({ ...s, [p.key]: !s[p.key] }))}
                  onMouseEnter={() => setHoverPill(p.key)}
                  onMouseLeave={() => setHoverPill(null)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "6px 12px 6px 8px",
                    borderRadius: 999,
                    border: `1.5px ${p.dashed ? "dashed" : "solid"} ${active || hovered ? p.color : T.hair}`,
                    background: active
                      ? `color-mix(in srgb, ${p.color} ${hovered ? 20 : 13}%, transparent)`
                      : hovered
                        ? T.inset
                        : "transparent",
                    color: active ? T.ink : T.muted,
                    fontFamily: T.sans,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    boxShadow: hovered ? "0 1px 4px rgba(0,0,0,0.12)" : "none",
                    transition: "background 120ms, border-color 120ms, box-shadow 120ms",
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 4,
                      border: `1.5px solid ${active ? p.color : T.faint}`,
                      background: active ? p.color : "transparent",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {active ? <CheckIcon width={11} height={11} strokeWidth={3.5} color="#fff" /> : null}
                  </span>
                  <span style={{ textDecoration: active ? "none" : "line-through" }}>{p.label}</span>
                  <span
                    style={{
                      background: active ? p.color : T.inset,
                      color: active ? "#fff" : T.muted,
                      borderRadius: 999,
                      padding: "0 7px",
                      fontSize: 11.5,
                      lineHeight: "18px",
                    }}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
            {Object.values(on).some((v) => !v) ? (
              <button
                type="button"
                onClick={() => setOn({ acquisition: true, merger: true, funding: true, undisclosed: true, other: true })}
                style={{
                  background: "none",
                  border: "none",
                  color: T.azure,
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: "pointer",
                  textDecoration: "underline",
                }}
              >
                Show all
              </button>
            ) : null}
          </div>
          <div style={{ fontSize: 12.5, color: T.body }}>
            {coverageNote}
          </div>
          <div style={{ fontSize: 11.5, color: T.muted }}>
            Click a type to show or hide it on the chart. Bubble area is scaled within each category — acquisitions
            compare with acquisitions, rounds with rounds.
          </div>
        </div>

        <div ref={wrapRef} style={{ padding: "0 4px 8px", overflowX: "auto" }}>
          {view === "timeline" ? (
            <BubbleChart timeline={timeline} items={visible} others={otherDots} width={width} />
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, color: T.body }}>
              <thead>
                <tr style={{ textAlign: "left", color: T.muted }}>
                  {["Date", "Type", "Event", "Counterparty", "Value"].map((h) => (
                    <th key={h} style={{ padding: "8px 10px", fontWeight: 600 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...visible].reverse().map((i) => (
                  <tr key={i.id} style={{ borderTop: `1px solid ${T.hair}` }}>
                    <td style={{ padding: "8px 10px", whiteSpace: "nowrap" }}>{i.date_display}</td>
                    <td style={{ padding: "8px 10px" }}>{i.deal_type}</td>
                    <td style={{ padding: "8px 10px" }}>{i.title}</td>
                    <td style={{ padding: "8px 10px" }}>{i.counterparties.map((c) => c.name).join(", ") || "—"}</td>
                    <td style={{ padding: "8px 10px" }}>
                      {i.value_label}
                      {i.value_kind === "estimated" ? " (est.)" : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {timeline.skipped_no_date > 0 ? (
          <div style={{ padding: "0 14px 12px", fontSize: 11.5, color: T.muted }}>
            {timeline.skipped_no_date} event{timeline.skipped_no_date === 1 ? "" : "s"} without a date not shown on the chart.
          </div>
        ) : null}
      </div>

      <EventsTable events={allEvents} companyName={companyName} />
    </div>
  );
}
