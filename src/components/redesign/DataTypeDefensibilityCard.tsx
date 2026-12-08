"use client";

import React from "react";
import { LinkPanel, T, descriptionBodyStyle } from "./primitives";
import { AIRiskCard, type AIRiskCardProps } from "./AIRiskCard";
import { type DataTypeCard } from "@/lib/companyDataType";
import { DefensibilityTag } from "./DefensibilityTag";

type Props = {
  dataType: DataTypeCard;
  aiRisk?: AIRiskCardProps | null;
  fillGridCell?: boolean;
};

function DataTypeInfoIcon({ title }: { title: string }) {
  return (
    <span
      title={title}
      aria-label={title}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 16,
        height: 16,
        borderRadius: "50%",
        border: `1px solid ${T.divider}`,
        color: T.muted,
        fontFamily: T.sans,
        fontSize: 10,
        fontWeight: 700,
        lineHeight: 1,
        flexShrink: 0,
        cursor: "help",
      }}
    >
      i
    </span>
  );
}

function DataTypeSection({ dataType }: { dataType: NonNullable<DataTypeCard> }) {
  const showSummaryLink = Boolean(dataType.summary);

  return (
    <div style={{ padding: "12px 14px 14px" }}>
      <div
        style={{
          fontFamily: T.sans,
          fontSize: 13.5,
          fontWeight: 600,
          color: T.ink,
          marginBottom: 10,
        }}
      >
        Moat Type
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div
          style={{
            ...descriptionBodyStyle,
            display: "flex",
            alignItems: "center",
            gap: 6,
            minWidth: 0,
            flex: "1 1 auto",
          }}
        >
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              fontWeight: 700,
            }}
          >
            {dataType.name}
          </span>
          {dataType.description ? (
            <DataTypeInfoIcon title={dataType.description} />
          ) : null}
        </div>

        <DefensibilityTag
          defensibility={dataType.defensibility}
          color={dataType.color}
          style={{
            flexShrink: 0,
            maxWidth: "48%",
            textAlign: "right",
            whiteSpace: "normal",
          }}
        />
      </div>

      {showSummaryLink ? (
        <div style={{ marginTop: 10 }}>
          <div
            style={{
              fontFamily: T.sans,
              fontSize: 11.5,
              color: T.muted,
              marginBottom: 4,
            }}
          >
            How we classified this
          </div>
          <p
            style={{
              margin: 0,
              fontFamily: T.sans,
              fontSize: 12.5,
              lineHeight: 1.55,
              color: T.body,
            }}
          >
            {dataType.summary}
          </p>
        </div>
      ) : null}
    </div>
  );
}

/** Moat Type card, with the AI Defensibility Index as its own card below. */
export function DataTypeDefensibilityCard({
  dataType,
  aiRisk,
}: Props) {
  const hasDataType = dataType != null;
  const hasAi = Boolean(aiRisk?.axes && aiRisk.axes.length > 0);

  if (!hasDataType && !hasAi) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {hasDataType ? (
        <LinkPanel fillGridCell={false}>
          <DataTypeSection dataType={dataType!} />
        </LinkPanel>
      ) : null}
      {hasAi ? <AIRiskCard {...aiRisk!} fillGridCell={false} hideDetail /> : null}
    </div>
  );
}
