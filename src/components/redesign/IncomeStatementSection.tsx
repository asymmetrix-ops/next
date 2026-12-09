"use client";

import { DataSourceTag } from "@/components/tags/DataSourceTag";
import React from "react";
import {
  LinkedH,
  T,
  FIN_METRIC_VALUE_CLASS,
  finMetricLabelStyle,
  finMetricsPeriodHeaderStyle,
} from "./primitives";
import type { NormalizedIncomeStatementRow } from "@/lib/incomeStatement";
import {
  formatIncomeStatementMoneyDisplay,
  formatIncomeStatementPeriodLabel,
  resolveIncomeStatementCurrency,
  sortIncomeStatementRowsAsc,
} from "@/lib/incomeStatement";
import type { CurrencyMode } from "@/types/financials";

export type IncomeStatementRow = NormalizedIncomeStatementRow;

type Props = {
  rows: IncomeStatementRow[];
  /** ISO currency code, e.g. "USD". Applied to value cells in platform mode. */
  currency?: string;
  currencyMode?: CurrencyMode;
};

function incomeMetrics(
  resolvedCurrency: string,
  currencyMode: CurrencyMode
) {
  return [
    {
      label: "Revenue (m)",
      getSource: (row: IncomeStatementRow) => row.source_labels?.revenue,
      getValue: (row: IncomeStatementRow) =>
        formatIncomeStatementMoneyDisplay(
          row,
          "revenue",
          currencyMode,
          resolvedCurrency
        ),
    },
    {
      label: "EBIT (m)",
      getSource: (row: IncomeStatementRow) => row.source_labels?.ebit,
      getValue: (row: IncomeStatementRow) =>
        formatIncomeStatementMoneyDisplay(
          row,
          "ebit",
          currencyMode,
          resolvedCurrency
        ),
    },
    {
      label: "EBITDA (m)",
      getSource: (row: IncomeStatementRow) => row.source_labels?.ebitda,
      getValue: (row: IncomeStatementRow) =>
        formatIncomeStatementMoneyDisplay(
          row,
          "ebitda",
          currencyMode,
          resolvedCurrency
        ),
    },
  ];
}

function formatPeriod(row: IncomeStatementRow): string {
  return formatIncomeStatementPeriodLabel(row);
}

const thStyle: React.CSSProperties = {
  ...finMetricsPeriodHeaderStyle,
  padding: "4px 8px 3px",
  textAlign: "center",
  fontWeight: 500,
  verticalAlign: "bottom",
};

const tdLabelStyle: React.CSSProperties = {
  ...finMetricLabelStyle,
  padding: "4px 4px 4px 0",
  textAlign: "left",
  whiteSpace: "normal",
  lineHeight: 1.35,
  fontSize: 13,
  fontWeight: 600,
  color: T.ink2,
};

/** Horizontal breathing room that used to live on the table's outer wrapper.
 * Moved onto the first/last cells so the <thead> row's gray background can
 * span the full card width edge-to-edge instead of leaving white gutters. */
const EDGE_PAD = 16;

function incomeStatementValueStyle(display: string): React.CSSProperties {
  const isEmpty = display === "-" || display === "—";
  return {
    fontFamily: T.sans,
    fontSize: 13,
    fontWeight: isEmpty ? 600 : 700,
    color: isEmpty ? T.faint : T.ink,
    fontVariantNumeric: "tabular-nums",
    padding: "4px 2px",
    textAlign: "center",
  };
}

/** Compact master-style income statement for the profile financial card. */
export function IncomeStatementTable({
  rows,
  currency = "",
  currencyMode = "preferred",
}: Props) {
  const orderedRows = sortIncomeStatementRowsAsc(rows);
  const resolvedCurrency = resolveIncomeStatementCurrency(
    orderedRows,
    currency.trim()
  );
  const metrics = incomeMetrics(resolvedCurrency, currencyMode);
  if (orderedRows.length === 0) return null;

  const periodCount = orderedRows.length;
  // Give the line-item label column more room than the value columns so it
  // doesn't get squeezed to the same width on narrow (mobile) cards.
  const labelColPct = periodCount <= 2 ? 34 : periodCount <= 4 ? 24 : 20;
  const valueColPct = (100 - labelColPct) / periodCount;

  return (
    <div
      className="income-statement-table"
      style={{
        paddingBottom: 8,
        overflowX: "auto",
      }}
    >
      <table
        className="income-statement-grid"
        style={{
          width: "100%",
          minWidth: periodCount > 4 ? `${periodCount * 100 + 80 + EDGE_PAD * 2}px` : undefined,
          borderCollapse: "collapse",
          tableLayout: "fixed",
        }}
      >
        <colgroup>
          <col style={{ width: `calc(${labelColPct}% - ${EDGE_PAD}px)` }} />
          {orderedRows.map((row, i) => (
            <col
              key={row.id}
              style={{
                width:
                  i === orderedRows.length - 1
                    ? `calc(${valueColPct}% - ${EDGE_PAD}px)`
                    : `${valueColPct}%`,
              }}
            />
          ))}
        </colgroup>
        <thead>
          <tr
            style={{
              background: T.paper,
              borderBottom: `1px solid ${T.hair}`,
            }}
          >
            <th style={{ ...thStyle, textAlign: "left", paddingLeft: EDGE_PAD }} />
            {orderedRows.map((row, i) => (
              <th
                key={row.id}
                style={
                  i === orderedRows.length - 1
                    ? { ...thStyle, paddingRight: EDGE_PAD }
                    : thStyle
                }
              >
                {formatPeriod(row)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {metrics.map((metric, metricIndex) => (
            <tr
              key={metric.label}
              className="income-statement-row"
              style={{
                borderBottom:
                  metricIndex === metrics.length - 1
                    ? "none"
                    : `1px solid ${T.hair}`,
              }}
            >
              <td style={{ ...tdLabelStyle, paddingLeft: EDGE_PAD }}>{metric.label}</td>
              {orderedRows.map((row, i) => {
                const display = metric.getValue(row);
                return (
                  <td
                    key={`${row.id}-${metric.label}`}
                    className={FIN_METRIC_VALUE_CLASS}
                    style={
                      i === orderedRows.length - 1
                        ? { ...incomeStatementValueStyle(display), paddingRight: EDGE_PAD }
                        : incomeStatementValueStyle(display)
                    }
                  >
                    {display === "-" || display === "—" ? (
                      display
                    ) : (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexWrap: "nowrap",
                          whiteSpace: "nowrap",
                          columnGap: 4,
                        }}
                      >
                        <span>{display}</span>
                        <DataSourceTag compact label={metric.getSource(row) ?? "Public"} />
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function IncomeStatementSection({
  rows,
  currency = "",
  currencyMode = "preferred",
}: Props) {
  const titleCurrency = currency.trim();
  return (
    <div
      style={{
        marginTop: 16,
        marginLeft: -16,
        marginRight: -16,
        borderTop: `1px solid ${T.hair}`,
      }}
    >
      <LinkedH showArrow={false}>
        Income statement{titleCurrency ? ` (${titleCurrency})` : ""}
      </LinkedH>
      <IncomeStatementTable
        rows={rows}
        currency={currency}
        currencyMode={currencyMode}
      />
    </div>
  );
}
