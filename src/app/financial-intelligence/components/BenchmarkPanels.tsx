  "use client";

  import React, { useCallback, useEffect, useRef, useState } from "react";
  import { createPortal } from "react-dom";
  import type {
    FiBenchmarkMetricRow,
    FiCompanyRow,
    FiHeadlineMetric,
    FiMetricFormat,
    FiMetricKey,
  } from "@/lib/financialIntelligence/types";
  import {
    FI_BENCHMARK_SECTIONS,
    FI_COMPOSITE_WEIGHTS,
    formatMetricPercentDelta,
    getMetricValueForDisplay,
    peerAggregateLabels,
  } from "@/lib/financialIntelligence/calculations";
  import type { FiPeerAggregateMode } from "@/lib/financialIntelligence/types";
  import {
    getMetricSourceType,
    type FiMetricSourceType,
  } from "@/lib/financialIntelligence/sourceTypes";
  import { PercentileBar, PctPill } from "./benchmark-viz";
  import { fmtFiMetric, SourceColoredValue } from "./SourceTypeValue";
  import { formatFiMetricsPeriodDisplay } from "@/lib/financialIntelligence/mappers";
  import { resolveFiMetricKeyDisplayCurrency } from "@/lib/financialIntelligence/fieldCurrency";
  import { usePlatformCurrency } from "@/components/providers/PlatformCurrencyProvider";
  import type { Currency } from "@/lib/fxRates";
import { CompanyAvatar } from "@/components/CompanyAvatar";

  const FONT = "var(--font-sans)";

  // Deterministic per-company avatar color + initials — matches the
  // FinancialBenchmark design's drill-down company grid.
  const AVATAR_PALETTE = [
    "#2A46EA", "#0F7B6C", "#D24534", "#7A5BD0", "#E0A32E",
    "#0B6E99", "#1B6E3A", "#8C3A5A", "#3B4C6B", "#B5763A",
  ];
  function avatarColorFor(id: number): string {
    return AVATAR_PALETTE[Math.abs(id) % AVATAR_PALETTE.length];
  }
  function initialsFor(name: string): string {
    return name
      .replace(/[^A-Za-z0-9 ]/g, "")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  }

  function MetricValueWithSource({
    value,
    format,
    sourceType,
    fontWeight,
    hasActiveSourceFilter = false,
    displayCurrencyCode,
  }: {
    value: number | null;
    format: FiMetricFormat;
    sourceType?: FiMetricSourceType | string | null;
    fontWeight?: number;
    hasActiveSourceFilter?: boolean;
    displayCurrencyCode?: string;
  }) {
    return (
      <SourceColoredValue
        value={value}
        format={format}
        sourceType={sourceType}
        fontWeight={fontWeight ?? 600}
        hiddenBySourceFilter={hasActiveSourceFilter && value == null}
        displayCurrencyCode={displayCurrencyCode}
      />
    );
  }

  function fmtDelta(
    delta: number | null,
    format: FiMetricFormat,
    higherIsBetter: boolean,
    aggregateNoun: string,
    currencyCode: Currency | string = "USD"
  ): { text: string; positive: boolean | null } {
    if (delta == null || !Number.isFinite(delta)) return { text: "—", positive: null };
    const sign = delta > 0 ? "+" : "";
    let text: string;
    if (format === "percent") {
      text = `${formatMetricPercentDelta(delta)} vs ${aggregateNoun}`;
    }
    else if (format === "currency") {
      text = `${sign}${fmtFiMetric(Math.abs(delta), "currency", currencyCode).replace(/^—$/, "0")} vs ${aggregateNoun}`;
    }
    else if (format === "currency_k") {
      text = `${sign}${fmtFiMetric(Math.abs(delta), "currency_k", currencyCode).replace(/^—$/, "0")} vs ${aggregateNoun}`;
    }
    else if (format === "count") text = `${sign}${Math.round(delta).toLocaleString()} vs ${aggregateNoun}`;
    else text = `${sign}${Math.round(delta)}x vs ${aggregateNoun}`;
    const positive = higherIsBetter ? delta >= 0 : delta <= 0;
    return { text, positive };
  }

  function fmtHeadlineDeltaParen(
    delta: number | null,
    format: FiMetricFormat,
    higherIsBetter: boolean,
    currencyCode: Currency | string = "USD"
  ): { text: string; positive: boolean | null } {
    if (delta == null || !Number.isFinite(delta)) return { text: "", positive: null };
    const sign = delta > 0 ? "+" : delta < 0 ? "-" : "";
    let text: string;
    if (format === "percent") {
      text = formatMetricPercentDelta(delta, { paren: true });
    } else if (format === "currency") {
      text = `(${sign}${fmtFiMetric(Math.abs(delta), "currency", currencyCode).replace(/^—$/, "0")})`;
    } else if (format === "currency_k") {
      text = `(${sign}${fmtFiMetric(Math.abs(delta), "currency_k", currencyCode).replace(/^—$/, "0")})`;
    } else if (format === "count") {
      text = `(${sign}${Math.abs(Math.round(delta)).toLocaleString()})`;
    } else {
      text = `(${sign}${Math.abs(Math.round(delta))}x)`;
    }
    const positive = higherIsBetter ? delta >= 0 : delta <= 0;
    return { text, positive };
  }

  function MetricBreakdown({
    row,
    target,
    peers,
    isLast,
    peerAggregateMode,
    allowedSourceTypes,
    preferredCurrencyCode = "USD",
  }: {
    row: FiBenchmarkMetricRow;
    target: FiCompanyRow;
    peers: FiCompanyRow[];
    isLast: boolean;
    peerAggregateMode: FiPeerAggregateMode;
    allowedSourceTypes?: FiMetricSourceType[];
    preferredCurrencyCode?: string;
  }) {
    const { currency } = usePlatformCurrency();
    const fallbackCurrency = preferredCurrencyCode || currency;
    const aggregateLabels = peerAggregateLabels(peerAggregateMode);
    const metricKey = row.key as FiMetricKey;
    const list = [
      {
        id: target.company_id,
        name: target.company_name,
        value: row.targetValue,
        sourceType: getMetricSourceType(target, metricKey),
        isTarget: true,
        row: target,
      },
      ...peers.map((peer) => ({
        id: peer.company_id,
        name: peer.company_name,
        value: getMetricValueForDisplay(peer, metricKey, allowedSourceTypes),
        sourceType: getMetricSourceType(peer, metricKey),
        isTarget: false,
        row: peer,
      })),
    ].filter(
      (entry): entry is typeof entry & { value: number } =>
        entry.value != null && Number.isFinite(entry.value)
    );

    list.sort((a, b) =>
      row.higherIsBetter ? b.value - a.value : a.value - b.value
    );

    if (list.length === 0) {
      return (
        <div
          style={{
            background: "var(--ax-gray-25)",
            borderBottom: isLast ? "none" : "1px solid var(--ax-gray-100)",
            padding: "12px 16px 14px 38px",
            fontSize: 12,
            color: "var(--fg-4)",
            fontStyle: "italic",
            fontFamily: FONT,
          }}
        >
          No values reported for this metric.
        </div>
      );
    }

    const values = list.map((entry) => entry.value);
    const maxAbs = Math.max(...values.map((v) => Math.abs(v))) || 1;

    const items = list.map((entry, index) => {
      const fill = Math.max(2, (Math.abs(entry.value) / maxAbs) * 100);
      const isTarget = entry.isTarget;
      return (
        <div
          key={entry.id}
          style={{
            display: "grid",
            gridTemplateColumns: "28px minmax(0, 150px) minmax(0, 1fr) 76px",
            alignItems: "center",
            gap: 10,
            padding: "6px 8px",
            borderRadius: 6,
            background: isTarget ? "var(--ax-cyan-50)" : "transparent",
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "var(--ax-gray-400)",
              fontVariantNumeric: "tabular-nums",
              textAlign: "right",
            }}
          >
            {index + 1}
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            {entry.row.company_logo ? (
              <CompanyAvatar
                name={entry.name}
                logo={entry.row.company_logo}
                size={19}
                fallbackColor={avatarColorFor(entry.id)}
              />
            ) : (
              <span
                style={{
                  width: 19,
                  height: 19,
                  borderRadius: 5,
                  flexShrink: 0,
                  background: avatarColorFor(entry.id),
                  color: "#fff",
                  fontSize: 7.5,
                  fontWeight: 800,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {initialsFor(entry.name)}
              </span>
            )}
            <span
              style={{
                fontSize: 12.5,
                fontWeight: isTarget ? 800 : 500,
                color: isTarget ? "var(--ax-cyan-800)" : "var(--fg-2)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {entry.name}
            </span>
          </span>
          <span style={{ position: "relative", height: 8, background: "var(--ax-gray-100)", borderRadius: 4 }}>
            <span
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: `${fill}%`,
                borderRadius: 4,
                background: isTarget ? "var(--t-azure-fill)" : "var(--ax-cyan-300)",
              }}
            />
          </span>
          <span
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              textAlign: "right",
              color: isTarget ? "var(--ax-cyan-800)" : "var(--fg-2)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {fmtFiMetric(
              entry.value,
              row.format,
              resolveFiMetricKeyDisplayCurrency(entry.row, metricKey, fallbackCurrency)
            )}
          </span>
        </div>
      );
    });

    return (
      <div
        style={{
          background: "var(--ax-gray-50)",
          borderBottom: isLast ? "none" : "1px solid var(--ax-gray-100)",
          padding: "11px 16px 14px 38px",
          fontFamily: FONT,
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 10, marginBottom: 9 }}>
          <strong style={{ fontSize: 12.5, fontWeight: 800, color: "var(--fg-1)" }}>
            {row.label} — every company in the benchmark
          </strong>
          <span style={{ fontSize: 11.5, color: "var(--fg-3)" }}>
            ranked {row.higherIsBetter ? "high to low" : "low to high"} · {list.length} companies · peer{" "}
            {aggregateLabels.noun}{" "}
            {fmtFiMetric(row.peerMedian, row.format, row.displayCurrencyCode ?? fallbackCurrency)}
          </span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: "var(--t-panel)",
            border: "1px solid var(--border-1)",
            borderRadius: "var(--r-md)",
            padding: "4px 14px",
          }}
        >
          {items}
        </div>
      </div>
    );
  }

  interface CompositeHeroProps {
    compositePercentile: number | null;
    targetName?: string;
    peerCount?: number;
  }

  const pillarSummary = (() => {
    const byPillar = new Map<string, { weight: number; metrics: string[] }>();
    for (const m of FI_COMPOSITE_WEIGHTS.metrics) {
      const entry = byPillar.get(m.pillar) ?? { weight: 0, metrics: [] };
      entry.weight += m.weight;
      entry.metrics.push(`${m.label} ${m.weight}`);
      byPillar.set(m.pillar, entry);
    }
    return Array.from(byPillar, ([name, v]) => ({
      name,
      weight: v.weight,
      metrics: v.metrics.join(", "),
    })).sort((a, b) => b.weight - a.weight);
  })();

  function CompositePercentileInfoTooltip() {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties>({});

    const updatePosition = useCallback(() => {
      const anchor = anchorRef.current;
      const popover = popoverRef.current;
      if (!anchor) return;

      const rect = anchor.getBoundingClientRect();
      const padding = 12;
      const gap = 8;
      const popoverW = popover?.offsetWidth ?? 300;
      const popoverH = popover?.offsetHeight ?? 180;
      const viewportW = window.innerWidth;
      const viewportH = window.innerHeight;

      let left = rect.left + rect.width / 2 - popoverW / 2;
      left = Math.max(padding, Math.min(left, viewportW - popoverW - padding));

      let top = rect.bottom + gap;
      if (top + popoverH > viewportH - padding) {
        top = rect.top - gap - popoverH;
      }
      top = Math.max(padding, top);

      setPopoverStyle({ left, top });
    }, []);

    const show = useCallback(() => {
      updatePosition();
      setOpen(true);
    }, [updatePosition]);

    const hide = useCallback(() => setOpen(false), []);

    useEffect(() => {
      if (!open) return;
      updatePosition();
      const frame = requestAnimationFrame(updatePosition);
      window.addEventListener("scroll", updatePosition, true);
      window.addEventListener("resize", updatePosition);
      return () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("scroll", updatePosition, true);
        window.removeEventListener("resize", updatePosition);
      };
    }, [open, updatePosition]);

    useEffect(() => {
      if (!open) return;
      const onPointerDown = (event: PointerEvent) => {
        if (!(event.target instanceof Node)) return;
        if (anchorRef.current?.contains(event.target)) return;
        if (popoverRef.current?.contains(event.target)) return;
        hide();
      };
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") hide();
      };
      document.addEventListener("pointerdown", onPointerDown);
      document.addEventListener("keydown", onKeyDown);
      return () => {
        document.removeEventListener("pointerdown", onPointerDown);
        document.removeEventListener("keydown", onKeyDown);
      };
    }, [open, hide]);

    return (
      <>
        <button
          ref={anchorRef}
          type="button"
          aria-label="What is composite percentile?"
          aria-expanded={open}
          onMouseEnter={show}
          onMouseLeave={hide}
          onClick={() => {
            updatePosition();
            setOpen((prev) => !prev);
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 16,
            height: 16,
            borderRadius: "50%",
            border: "1px solid rgba(255,255,255,0.35)",
            background: "transparent",
            color: "rgba(255,255,255,0.85)",
            fontSize: 10,
            fontWeight: 700,
            cursor: "help",
            flexShrink: 0,
            padding: 0,
            fontFamily: FONT,
          }}
        >
          i
        </button>
        {open &&
          createPortal(
            <div
              ref={popoverRef}
              role="tooltip"
              onMouseEnter={show}
              onMouseLeave={hide}
              style={{
                ...popoverStyle,
                position: "fixed",
                zIndex: 9999,
                width: "min(20rem, calc(100vw - 1.5rem))",
                borderRadius: "var(--r-md)",
                border: "1px solid var(--border-1)",
                background: "var(--t-panel)",
                boxShadow: "var(--shadow-lg)",
                padding: "12px 14px",
                fontFamily: FONT,
                color: "var(--fg-2)",
                fontSize: 12,
                lineHeight: 1.55,
              }}
            >
              <div style={{ fontWeight: 700, color: "var(--fg-1)", marginBottom: 6 }}>
                Composite percentile
              </div>
              <p style={{ margin: "0 0 8px" }}>
                An overall score from 0–100 showing how the target ranks against its peer set.
                Each metric is converted into a percentile rank vs peers (higher is better),
                then combined using the weights below.
              </p>
              <div style={{ margin: "0 0 8px" }}>
                {pillarSummary.map((pillar) => (
                  <div
                    key={pillar.name}
                    style={{ display: "flex", justifyContent: "space-between", gap: 8 }}
                  >
                    <span>
                      <strong style={{ color: "var(--fg-1)" }}>{pillar.name}</strong>{" "}
                      <span style={{ color: "var(--fg-3)" }}>({pillar.metrics})</span>
                    </span>
                    <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>
                      {pillar.weight}
                    </span>
                  </div>
                ))}
              </div>
              <p style={{ margin: 0, color: "var(--fg-3)", fontSize: 11.5 }}>
                If a metric is missing, its weight is spread proportionally across the metrics
                the company does have. A score is shown only when metrics worth at least{" "}
                {Math.round(FI_COMPOSITE_WEIGHTS.minCoverage * 100)}% of the weight have data,
                including Revenue Growth; otherwise it reads &quot;Insufficient data&quot;. Churn,
                NRR components and Rule of 40 are shown as data but not scored, to avoid
                counting overlaps twice.
              </p>
            </div>,
            document.body
          )}
      </>
    );
  }

  export function CompositeHero({
    compositePercentile,
    targetName,
    peerCount,
  }: CompositeHeroProps) {
    const score = compositePercentile ?? 0;

    return (
      <div
        style={{
          background: "linear-gradient(165deg, var(--ax-cyan-900), var(--ax-cyan-950))",
          color: "white",
          borderRadius: "var(--r-lg)",
          padding: "16px 18px",
          minHeight: 132,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          fontFamily: FONT,
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <div
              style={{
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: "0.09em",
                textTransform: "uppercase",
                color: "rgba(255,255,255,0.6)",
              }}
            >
              Composite percentile
            </div>
            <CompositePercentileInfoTooltip />
          </div>
          {targetName != null && peerCount != null && (
            <div style={{ fontSize: 12.5, color: "rgba(255,255,255,0.7)", marginTop: 2 }}>
              {targetName} vs {peerCount} peers
            </div>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 10 }}>
          <span
            style={{
              fontSize: "var(--fs-40)",
              fontWeight: 800,
              letterSpacing: "-0.03em",
              lineHeight: 1,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {compositePercentile ?? (
              <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: 0 }}>
                Insufficient data
              </span>
            )}
          </span>
          {compositePercentile != null && (
            <span style={{ fontSize: 15, fontWeight: 600, color: "rgba(255,255,255,0.7)" }}>
              / 100
            </span>
          )}
        </div>
        <div
          style={{
            marginTop: 10,
            height: 6,
            background: "rgba(255,255,255,0.15)",
            borderRadius: 3,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${score}%`,
              height: "100%",
              background: "var(--ax-cyan-400)",
              borderRadius: 3,
            }}
          />
        </div>
      </div>
    );
  }

  export function HeadlineMetricCards({
    metrics,
    peerAggregateMode = "median",
    hasActiveSourceFilter = false,
    preferredCurrencyCode = "USD",
  }: {
    metrics: FiHeadlineMetric[];
    peerAggregateMode?: FiPeerAggregateMode;
    hasActiveSourceFilter?: boolean;
    preferredCurrencyCode?: string;
  }) {
    const { currency } = usePlatformCurrency();
    const fallbackCurrency = preferredCurrencyCode || currency;
    const aggregateLabels = peerAggregateLabels(peerAggregateMode);
    return (
      <>
        {metrics.map((metric) => {
          const metricCurrency = metric.displayCurrencyCode ?? fallbackCurrency;
          const deltaParen = fmtHeadlineDeltaParen(
            metric.deltaVsMedian,
            metric.format,
            metric.higherIsBetter,
            metricCurrency
          );
          const medianText =
            metric.peerMedian != null && Number.isFinite(metric.peerMedian)
              ? fmtFiMetric(metric.peerMedian, metric.format, metricCurrency)
              : null;

          return (
            <div
              key={metric.key}
              style={{
                background: "var(--t-panel)",
                border: "1px solid var(--border-1)",
                borderRadius: "var(--r-lg)",
                padding: "14px 16px",
                minHeight: 132,
                display: "flex",
                flexDirection: "column",
                fontFamily: FONT,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div
                  style={{
                    fontSize: "var(--fs-13)",
                    fontWeight: 700,
                    color: "var(--fg-3)",
                  }}
                >
                  {metric.label}
                </div>
                <PctPill pct={metric.percentile} small />
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  flexWrap: "wrap",
                  gap: "4px 8px",
                  marginTop: 8,
                }}
              >
                <SourceColoredValue
                  value={metric.targetValue}
                  format={metric.format}
                  sourceType={metric.targetSourceType}
                  fontWeight={800}
                  fontSize={26}
                  letterSpacing="-0.024em"
                  justify="flex-start"
                  hiddenBySourceFilter={
                    hasActiveSourceFilter && metric.targetValue == null
                  }
                  displayCurrencyCode={metricCurrency}
                />
                {medianText != null && (
                  <span
                    style={{
                      fontSize: 12.5,
                      fontWeight: 400,
                      color: "var(--fg-3)",
                    }}
                  >
                    {aggregateLabels.vsPeer} {medianText}
                  </span>
                )}
                {deltaParen.positive != null && (
                  <span
                    style={{
                      fontSize: "var(--fs-13)",
                      fontWeight: 700,
                      color: deltaParen.positive
                        ? "var(--ax-positive)"
                        : "var(--ax-negative)",
                    }}
                  >
                    {deltaParen.text}
                  </span>
                )}
              </div>
              <div style={{ marginTop: 14 }}>
                <PercentileBar pct={metric.percentile} />
              </div>
            </div>
          );
        })}
      </>
    );
  }

  interface BenchmarkTableProps {
    rows: FiBenchmarkMetricRow[];
    targetName: string;
    target: FiCompanyRow;
    peers: FiCompanyRow[];
    peerAggregateMode?: FiPeerAggregateMode;
    hasActiveSourceFilter?: boolean;
    allowedSourceTypes?: FiMetricSourceType[];
    preferredCurrencyCode?: string;
  }

  const SCORECARD_COLS = "190px 64px 92px 92px 1fr 96px 92px";

  export function BenchmarkTable({
    rows,
    targetName,
    target,
    peers,
    peerAggregateMode = "median",
    hasActiveSourceFilter = false,
    allowedSourceTypes,
    preferredCurrencyCode = "USD",
  }: BenchmarkTableProps) {
    const { currency } = usePlatformCurrency();
    const fallbackCurrency = preferredCurrencyCode || currency;
    const aggregateLabels = peerAggregateLabels(peerAggregateMode);
    const targetPeriod = formatFiMetricsPeriodDisplay(target);
    const [openMetricKey, setOpenMetricKey] = useState<string | null>(null);
    const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
    // Only metrics that feed the composite percentile are shown by default;
    // every other metric group is opt-in via the "More metrics" bar.
    const [extraGroups, setExtraGroups] = useState<Set<string>>(new Set());
    const toggleExtraGroup = (groupId: string) =>
      setExtraGroups((prev) => {
        const next = new Set(prev);
        if (next.has(groupId)) next.delete(groupId);
        else next.add(groupId);
        return next;
      });

    const toggleSection = (sectionId: string) => {
      setCollapsedSections((prev) => {
        const next = new Set(prev);
        if (next.has(sectionId)) next.delete(sectionId);
        else next.add(sectionId);
        return next;
      });
    };

    const th: React.CSSProperties = {
      fontSize: 10,
      fontWeight: 800,
      letterSpacing: "0.09em",
      textTransform: "uppercase",
      color: "var(--fg-3)",
      fontFamily: FONT,
      minWidth: 0,
    };

    const rowByKey = new Map(rows.map((row) => [String(row.key), row]));
    const weightByKey = new Map<string, number>(
      FI_COMPOSITE_WEIGHTS.metrics.map((m) => [String(m.key), m.weight])
    );
    const pillarByKey = new Map<string, string>(
      FI_COMPOSITE_WEIGHTS.metrics.map((m) => [String(m.key), m.pillar])
    );
    const weightTotal = FI_COMPOSITE_WEIGHTS.metrics.reduce((sum, m) => sum + m.weight, 0);
    const formatWeightTotal = Number.isInteger(weightTotal) ? String(weightTotal) : weightTotal.toFixed(1);

    // Group 1: the composite (weighted) metrics, in weight-config order.
    // Remaining groups: every non-weighted metric, by the existing sections.
    const compositeKeys = FI_COMPOSITE_WEIGHTS.metrics.map((m) => String(m.key));
    const scoreGroups: Array<{
      id: string;
      label: string;
      note: string;
      weighted: boolean;
      keys: string[];
    }> = [
      {
        id: "composite",
        label: "Composite metrics",
        note: `Weighted · ${formatWeightTotal}%`,
        weighted: true,
        keys: compositeKeys,
      },
      ...FI_BENCHMARK_SECTIONS.map((section) => ({
        id: section.id,
        label: section.label,
        note: "Not weighted",
        weighted: false,
        keys: section.keys.map(String).filter((key) => !weightByKey.has(key)),
      })),
    ];
    const extraGroupDefs = scoreGroups.filter(
      (group) => !group.weighted && group.keys.some((key) => rowByKey.has(key))
    );
    const extraRowCount = (group: (typeof scoreGroups)[number]) =>
      group.keys.filter((key) => rowByKey.has(key)).length;
    const visibleGroups = scoreGroups.filter(
      (group) => group.weighted || extraGroups.has(group.id)
    );

    const renderMetricRow = (
      row: FiBenchmarkMetricRow,
      index: number,
      sectionLength: number,
      isLastSection: boolean
    ) => {
      const delta = fmtDelta(
        row.deltaVsMedian,
        row.format,
        row.higherIsBetter,
        aggregateLabels.noun,
        row.displayCurrencyCode ?? fallbackCurrency
      );
      const isLastInSection = index === sectionLength - 1;
      const isLastOverall = isLastSection && isLastInSection;
      const isOpen = openMetricKey === String(row.key);
      const rowBorder = isOpen || !isLastOverall ? "1px solid var(--ax-gray-100)" : "none";

      return (
        <React.Fragment key={String(row.key)}>
          <div
            role="button"
            tabIndex={0}
            onClick={() => setOpenMetricKey(isOpen ? null : String(row.key))}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setOpenMetricKey(isOpen ? null : String(row.key));
              }
            }}
            onMouseEnter={(e) => {
              if (!isOpen) e.currentTarget.style.background = "var(--ax-gray-25)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = isOpen ? "var(--ax-gray-25)" : "transparent";
            }}
            style={{
              display: "grid",
              gridTemplateColumns: SCORECARD_COLS,
              alignItems: "center",
              padding: "11px 16px",
              borderBottom: rowBorder,
              cursor: "pointer",
              background: isOpen ? "var(--ax-gray-25)" : "transparent",
            }}
          >
            <div style={{ fontSize: "var(--fs-13)", color: "var(--fg-2)", minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 600,
                  color: "var(--fg-1)",
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    flexShrink: 0,
                    transform: isOpen ? "rotate(90deg)" : "rotate(0deg)",
                    transition: "transform 120ms",
                    color: "var(--fg-4)",
                  }}
                >
                  ›
                </span>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {row.label}
                </span>
              </div>
              {pillarByKey.get(String(row.key)) ? (
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--fg-3)",
                    marginTop: 1,
                    paddingLeft: 17,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {pillarByKey.get(String(row.key))}
                </div>
              ) : null}
            </div>
            <div
              style={{
                textAlign: "right",
                fontWeight: 700,
                fontSize: "var(--fs-13)",
                color: "var(--fg-2)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {weightByKey.has(String(row.key)) ? (
                `${weightByKey.get(String(row.key))}%`
              ) : (
                <span style={{ color: "var(--fg-4)", fontWeight: 500 }}>–</span>
              )}
            </div>
            <div
              style={{
                textAlign: "right",
                fontWeight: 600,
                fontSize: "var(--fs-13)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <MetricValueWithSource
                value={row.targetValue}
                format={row.format}
                sourceType={row.targetSourceType}
                hasActiveSourceFilter={hasActiveSourceFilter}
                displayCurrencyCode={row.displayCurrencyCode ?? fallbackCurrency}
              />
            </div>
            <div
              style={{
                textAlign: "right",
                color: "var(--fg-3)",
                fontSize: "var(--fs-13)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <div>{fmtFiMetric(row.peerMedian, row.format, row.displayCurrencyCode ?? fallbackCurrency)}</div>
              {delta.positive != null && (
                <div
                  style={{
                    fontSize: 10,
                    marginTop: 2,
                    color: delta.positive ? "var(--ax-positive)" : "var(--ax-negative)",
                  }}
                >
                  {delta.text.split(" vs")[0]}
                </div>
              )}
            </div>
            <div style={{ paddingLeft: 8, paddingRight: 8 }} onClick={(e) => e.stopPropagation()}>
              <PercentileBar
                pct={row.percentile}
                height={14}
                showNumber={false}
                showScale={false}
              />
            </div>
            <div style={{ textAlign: "center" }}>
              <PctPill pct={row.percentile} />
            </div>
            <div
              style={{
                textAlign: "center",
                fontSize: "var(--fs-13)",
                color: "var(--fg-2)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {row.rank != null && row.rankTotal != null ? (
                <>
                  <strong style={{ color: "var(--fg-1)", fontWeight: 700 }}>#{row.rank}</strong>{" "}
                  <span style={{ color: "var(--fg-4)" }}>/ {row.rankTotal}</span>
                </>
              ) : (
                "—"
              )}
            </div>
          </div>
          {isOpen && (
            <MetricBreakdown
              row={row}
              target={target}
              peers={peers}
              isLast={isLastOverall}
              peerAggregateMode={peerAggregateMode}
              allowedSourceTypes={allowedSourceTypes}
              preferredCurrencyCode={fallbackCurrency}
            />
          )}
        </React.Fragment>
      );
    };

    return (
      <div
        style={{
          background: "var(--t-panel)",
          border: "1px solid var(--border-1)",
          borderRadius: "var(--r-lg)",
          overflowX: "auto",
          overflowY: "visible",
          fontFamily: FONT,
        }}
      >
        <div style={{ minWidth: 830 }}>
          {extraGroupDefs.length > 0 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
                padding: "12px 16px",
                borderBottom: "1px solid var(--ax-gray-100)",
              }}
            >
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: "0.09em",
                  textTransform: "uppercase",
                  color: "var(--fg-3)",
                  marginRight: 4,
                }}
              >
                More metrics
              </span>
              {extraGroupDefs.map((group) => {
                const on = extraGroups.has(group.id);
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => toggleExtraGroup(group.id)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      height: 32,
                      padding: "0 12px",
                      borderRadius: 999,
                      border: `1px ${on ? "solid" : "dashed"} var(--ax-cyan-200)`,
                      background: on ? "var(--ax-cyan-50)" : "var(--t-panel)",
                      color: on ? "var(--ax-cyan-700)" : "var(--fg-2)",
                      fontFamily: FONT,
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {on ? "✓" : "+"} {group.label}
                    <span style={{ fontSize: 11, fontWeight: 700, color: "var(--fg-3)" }}>
                      {extraRowCount(group)}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() =>
                  setExtraGroups(
                    extraGroups.size === extraGroupDefs.length
                      ? new Set()
                      : new Set(extraGroupDefs.map((group) => group.id))
                  )
                }
                style={{
                  marginLeft: "auto",
                  border: "none",
                  background: "none",
                  fontFamily: FONT,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--fg-link)",
                  cursor: "pointer",
                }}
              >
                {extraGroups.size === extraGroupDefs.length
                  ? "Show weighted only"
                  : `Show all ${extraGroupDefs.reduce((n, g) => n + extraRowCount(g), 0)}`}
              </button>
            </div>
          )}
          {/* Header — single row, same nested grid as data rows */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: SCORECARD_COLS,
              alignItems: "center",
              padding: "10px 16px",
              borderBottom: "1px solid var(--border-1)",
              background: "var(--ax-gray-25)",
            }}
          >
            <div style={th}>Metric</div>
            <div style={{ ...th, textAlign: "right" }}>Weight</div>
            <div
              style={{ ...th, textAlign: "right", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
              title={targetPeriod ? `${targetName} · ${targetPeriod}` : targetName}
            >
              <div style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{targetName}</div>
              {targetPeriod ? (
                <div
                  style={{
                    fontSize: 9,
                    fontWeight: 600,
                    letterSpacing: "0.04em",
                    color: "var(--fg-4)",
                    marginTop: 2,
                  }}
                >
                  {targetPeriod}
                </div>
              ) : null}
            </div>
            <div style={{ ...th, textAlign: "right" }}>{aggregateLabels.peerColumn}</div>
            <div style={{ ...th, textAlign: "center" }}>Ranking</div>
            <div style={{ ...th, textAlign: "center" }}>Percentile</div>
            <div style={{ ...th, textAlign: "center" }}>Rank</div>
          </div>

          {visibleGroups.map((section, sectionIndex) => {
            const sectionRows = section.keys
              .map((key) => rowByKey.get(key))
              .filter((row): row is FiBenchmarkMetricRow => row != null);
            if (sectionRows.length === 0) return null;
            const isLastSection = sectionIndex === visibleGroups.length - 1;
            const isCollapsed = collapsedSections.has(section.id);

            return (
              <React.Fragment key={section.id}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleSection(section.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleSection(section.id);
                    }
                  }}
                  style={{
                    padding: "8px 16px",
                    background: "var(--ax-gray-50)",
                    borderBottom: "1px solid var(--border-1)",
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    color: "var(--fg-3)",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    userSelect: "none",
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      flexShrink: 0,
                      transform: isCollapsed ? "rotate(0deg)" : "rotate(90deg)",
                      transition: "transform 120ms",
                      color: "var(--fg-4)",
                    }}
                  >
                    ›
                  </span>
                  <span>{section.label}</span>
                  <span
                    style={{
                      fontWeight: 600,
                      letterSpacing: 0,
                      textTransform: "none",
                      color: "var(--fg-4)",
                    }}
                  >
                    {section.note}
                  </span>
                  {!section.weighted && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleExtraGroup(section.id);
                      }}
                      style={{
                        marginLeft: "auto",
                        border: "none",
                        background: "none",
                        fontFamily: FONT,
                        fontSize: 12,
                        fontWeight: 600,
                        letterSpacing: 0,
                        textTransform: "none",
                        color: "var(--fg-link)",
                        cursor: "pointer",
                      }}
                    >
                      Hide
                    </button>
                  )}
                </div>
                {!isCollapsed &&
                  sectionRows.map((row, index) =>
                    renderMetricRow(row, index, sectionRows.length, isLastSection)
                  )}
              </React.Fragment>
            );
          })}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            padding: "10px 16px",
            fontSize: 11.5,
            color: "var(--fg-3)",
            flexWrap: "wrap",
            borderTop: "1px solid var(--border-1)",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                background: "var(--t-panel)",
                border: "2.5px solid var(--ax-cyan-600)",
                boxShadow: "var(--shadow-xs)",
              }}
            />
            Target
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                width: 28,
                height: 8,
                borderRadius: 4,
                background:
                  "linear-gradient(90deg, var(--ax-gray-100) 0%, var(--ax-cyan-200) 40%, var(--ax-cyan-500) 100%)",
              }}
            />
            0th → 100th percentile
          </span>
          <span style={{ flexBasis: "100%", fontSize: 11, color: "var(--fg-4)" }}>
            Pure ranking read — higher values rank higher (rank #1 = best in peer set).
          </span>
        </div>
      </div>
    );
  }

  /** @deprecated Use CompositeHero + HeadlineMetricCards */
  export function HeadStatCards({
    compositePercentile,
    peerCount,
    isDefaultMode,
    targetFinancialYear,
  }: {
    compositePercentile: number | null;
    peerCount: number;
    isDefaultMode: boolean;
    targetFinancialYear: number | null;
  }) {
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, fontFamily: FONT }}>
        <CompositeHero compositePercentile={compositePercentile} />
        <div style={{ gridColumn: "span 2", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div style={{ background: "var(--t-panel)", border: "1px solid var(--border-1)", borderRadius: "var(--r-lg)", padding: 16 }}>
            <div style={{ fontSize: 10, color: "var(--fg-3)", fontWeight: 700 }}>PEERS</div>
            <div style={{ fontSize: 28, fontWeight: 800 }}>{peerCount}</div>
            <div style={{ fontSize: 12, color: "var(--fg-3)" }}>
              {isDefaultMode ? "Default peer set" : "Filtered peer set"}
            </div>
          </div>
          <div style={{ background: "var(--t-panel)", border: "1px solid var(--border-1)", borderRadius: "var(--r-lg)", padding: 16 }}>
            <div style={{ fontSize: 10, color: "var(--fg-3)", fontWeight: 700 }}>TARGET FY</div>
            <div style={{ fontSize: 28, fontWeight: 800 }}>
              {targetFinancialYear ? `FY${targetFinancialYear}` : "—"}
            </div>
          </div>
        </div>
      </div>
    );
  }
