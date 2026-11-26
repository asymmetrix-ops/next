"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { LightBulbIcon } from "@heroicons/react/24/outline";
import { CountryFlagImg } from "@/components/corporate-events/CorporateEventPartyLink";
import { COUNTRY_FLAG_INLINE_SIZE_PX } from "@/lib/dealRadar";
import { getInsightHqCountryIso2 } from "@/lib/insightCountry";
import { decodeHtmlEntities, formatArticleDate } from "@/lib/contentArticleDisplay";
import { fetchIaContentType, type NewsArticle, type NewsRef } from "@/lib/news";
import { trackKeyAction } from "@/lib/tracking";
import type { ArticleSeries } from "@/types/insightsAnalysis";
import {
  dotPillStyleFromTone,
  ENTITY_TONES,
  formatTransactionStatusLabel,
  getInsightsTypeTone,
  getNewsSubtypeTone,
  getTransactionStatusTone,
  pillStyleFromTone,
  researchPillStyleFromTone,
} from "@/lib/tagColors";

type Props = {
  article: NewsArticle;
  variant?: "top" | "feed";
  /** Label linking the two Top Stories under Rule A. */
  relation?: "follow-up" | "previously" | "latest" | "original";
  /** Other articles in this article's series. */
  seriesLinks?: NewsRef[];
  /** Company profile News tab: why the article is listed ("Mentioned", "Same sector"). */
  reasonLabel?: string;
  /** Article about a whole sector: "Sector round-up" replaces the company name. */
  sectorRoundup?: boolean;
  /** Story / series chip when the article belongs to a series. */
  seriesChip?: { title: string | null; part: number; total: number } | null;
  /** Called when the article headline is opened. */
  onOpen?: () => void;
};

const NEUTRAL_TONE = { text: "var(--t-body)", fill: "var(--t-inset)", border: "var(--t-divider)" };

/** Content Series: "Part N of M" with prev/next, swapping the card's headline link and date. */
function PartsNav({ series, activeIndex, onChange }: { series: ArticleSeries; activeIndex: number; onChange: (i: number) => void }) {
  const parts = [...series.parts].sort((a, b) => a.part_number - b.part_number);
  const active = parts[activeIndex] ?? parts[0];
  return (
    <div className="nw-series-nav">
      {parts.length > 1 && (
        <button type="button" className="nw-series-arrow" aria-label="Previous part in series" disabled={activeIndex <= 0} onClick={() => onChange(activeIndex - 1)}>
          ‹
        </button>
      )}
      <span className="nw-series-btn" style={{ cursor: "default" }}>
        Part {active?.part_number ?? series.current_part} of {series.total_parts}
      </span>
      {parts.length > 1 && (
        <button type="button" className="nw-series-arrow" aria-label="Next part in series" disabled={activeIndex >= parts.length - 1} onClick={() => onChange(activeIndex + 1)}>
          ›
        </button>
      )}
    </div>
  );
}

function SeriesTag({ links }: { links: NewsRef[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="nw-series" ref={ref}>
      <button type="button" className="nw-series-btn" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}>
        Series · {links.length + 1}
        <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="nw-series-pop" role="group" aria-label="Articles in this series">
          <div className="nw-series-pop-title">Also in this series</div>
          {links.map((l) => (
            <Link key={l.id} href={`/article/${l.id}`}>
              {decodeHtmlEntities(l.headline)}
              {l.publication_date && <small>{formatArticleDate(l.publication_date)}</small>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** The I&A piece's type: from the feed when provided, otherwise looked up once. */
function useIaType(id: number, provided?: string) {
  const [type, setType] = useState(provided || "");
  useEffect(() => {
    if (provided) {
      setType(provided);
      return;
    }
    let cancelled = false;
    fetchIaContentType(id).then((t) => !cancelled && setType(t));
    return () => {
      cancelled = true;
    };
  }, [id, provided]);
  return type;
}

/**
 * Link to the related I&A piece: a distinct, clearly clickable pill (bulb +
 * label naming the piece's type, e.g. "Read our Company Analysis"), tinted to
 * match so it reads as a separate action from the article link underneath it.
 * Same look everywhere it appears (Top Stories, Recent News, and the
 * daily/weekly email templates).
 */
function IaLink({ ia }: { ia: NonNullable<NewsArticle["related_ia"]> }) {
  const type = useIaType(ia.id, ia.contentType);
  const tone = type ? getInsightsTypeTone(type) : NEUTRAL_TONE;
  const label = type ? `Read our ${type}` : "Read our analysis";
  const headline = ia.headline ? decodeHtmlEntities(ia.headline) : "";

  return (
    <Link
      href={`/article/${ia.id}`}
      className="nw-ia"
      style={{ background: tone.fill, borderColor: tone.border, color: tone.text }}
      title={headline ? `${label}: ${headline}` : label}
    >
      <LightBulbIcon aria-hidden="true" />
      {label}
    </Link>
  );
}

/** Max primary sectors shown before collapsing the rest into a "+n" tag — kept low so the row never wraps to a 2nd line. */
const SECTOR_TAG_CAP = 2;

/**
 * Primary sectors of the company of focus: up to 2, on their own single row
 * below the company/status line. Extra sectors collapse into a "+n" button —
 * same click-to-expand pattern as the Parties column on Corporate Events
 * (`PartyLinks`): click it to reveal the rest inline, click "Show less" to
 * collapse again.
 */
function SectorTags({
  sectors,
  label,
  tone = ENTITY_TONES.sector,
}: {
  sectors: string[];
  label?: string;
  tone?: Parameters<typeof pillStyleFromTone>[0];
}) {
  const [expanded, setExpanded] = useState(false);
  if (sectors.length === 0) return null;
  const overflowCount = Math.max(0, sectors.length - SECTOR_TAG_CAP);
  const visibleSectors = expanded ? sectors : sectors.slice(0, SECTOR_TAG_CAP);
  return (
    <div className="nw-tags">
      {label && <span className="nw-tags-label">{label}</span>}
      {visibleSectors.map((sector) => (
        <span className="nw-sector" key={sector} style={pillStyleFromTone(tone)}>
          {sector}
        </span>
      ))}
      {overflowCount > 0 && !expanded && (
        <button
          type="button"
          className="nw-sector-more"
          aria-expanded={false}
          aria-label={`Show ${overflowCount} more sectors`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setExpanded(true);
          }}
        >
          +{overflowCount}
        </button>
      )}
      {expanded && overflowCount > 0 && (
        <button
          type="button"
          className="nw-sector-less"
          aria-expanded={true}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setExpanded(false);
          }}
        >
          Show less
        </button>
      )}
    </div>
  );
}

export default function NewsCard({ article, variant = "feed", relation, seriesLinks, reasonLabel, sectorRoundup, seriesChip, onOpen }: Props) {
  const series = article.is_content_series && article.series ? article.series : null;
  const sortedParts = useMemo(
    () => (series ? [...series.parts].sort((a, b) => a.part_number - b.part_number) : []),
    [series]
  );
  const initialIndex = useMemo(() => {
    const byId = sortedParts.findIndex((p) => p.id === article.id);
    if (byId >= 0) return byId;
    const byNum = sortedParts.findIndex((p) => p.part_number === series?.current_part);
    return byNum >= 0 ? byNum : 0;
  }, [sortedParts, article.id, series]);
  const [partIndex, setPartIndex] = useState(initialIndex);
  const activePart = series ? sortedParts[partIndex] ?? sortedParts[0] : undefined;
  const linkedId = activePart?.id ?? article.id;

  const headline = decodeHtmlEntities(activePart?.headline || article.Headline || "") || "-";
  const strap = decodeHtmlEntities(article.Strapline || "");
  const focus = article.companies_of_focus?.[0];
  const iso2 = getInsightHqCountryIso2(article);
  const subType = (article.News_Sub_Type || article.news_sub_type || "").trim();
  const subTone = subType ? getNewsSubtypeTone(subType) : null;
  const ia = article.related_ia;
  const hasSeries = !!seriesLinks && seriesLinks.length > 0;

  return (
    <article
      className={`nw-card nw-card-${variant}`}
      style={subTone?.dot ? ({ ["--nw-accent" as string]: subTone.dot } as React.CSSProperties) : undefined}
    >
      <div className="nw-card-body">
        <div className="nw-card-meta">
          {reasonLabel && <span className="nw-badge nw-badge-prev">{reasonLabel}</span>}
          {relation === "follow-up" && <span className="nw-badge nw-badge-link">Follow-up</span>}
          {relation === "previously" && <span className="nw-badge nw-badge-prev">Previously</span>}
          {relation === "latest" && <span className="nw-badge nw-badge-link">Latest</span>}
          {relation === "original" && <span className="nw-badge nw-badge-prev">Original story</span>}
          {subTone ? (
            <span style={dotPillStyleFromTone(subTone)}>{subType}</span>
          ) : (
            <span className="nw-badge">News</span>
          )}
          <span>{formatArticleDate(activePart?.publication_date || article.Publication_Date)}</span>
        </div>

        <h3 className="nw-card-title">
          <Link href={`/article/${linkedId}`} title={headline} onClick={onOpen}>
            {headline}
          </Link>
        </h3>

        {strap ? (
          <p className="nw-strap">{strap}</p>
        ) : (
          // Reserve the "about" rows even without a strapline, so cards line up across the row.
          <p className="nw-strap" aria-hidden="true">
            &nbsp;
          </p>
        )}

        {sectorRoundup ? (
          <span className="nw-company">Sector round-up</span>
        ) : focus ? (
          <span className="nw-company">
            <Link
              href={`/company/${focus.id}`}
              className="nw-company-link"
              onClick={() => {
                if (window.location.pathname.startsWith("/news")) {
                  trackKeyAction({
                    section: "news",
                    action: "company_of_focus_clicked",
                    actionDetail: "news_page",
                    targetType: "company",
                    targetId: focus.id,
                  });
                }
              }}
            >
              {focus.name}
            </Link>
            {iso2 && <CountryFlagImg iso2={iso2} size={COUNTRY_FLAG_INLINE_SIZE_PX * 1.25} />}
            {article.focus_tags?.transactionStatus && (
              <span style={researchPillStyleFromTone(getTransactionStatusTone(article.focus_tags.transactionStatus))}>
                {formatTransactionStatusLabel(article.focus_tags.transactionStatus)}
              </span>
            )}
          </span>
        ) : (
          <span className="nw-company" aria-hidden="true" />
        )}

        {/* Sectors */}
        {article.sector_groups ? (
          <>
            <SectorTags label="Primary sectors" sectors={article.sector_groups.primary} />
            <SectorTags
              label="Secondary sectors"
              sectors={article.sector_groups.secondary}
              tone={ENTITY_TONES.subsector}
            />
          </>
        ) : (
          article.focus_tags && <SectorTags sectors={article.focus_tags.primarySectors} />
        )}

        {(ia || hasSeries || series || seriesChip) && (
          <div className="nw-card-foot">
            {series && <PartsNav series={series} activeIndex={partIndex} onChange={setPartIndex} />}
            {hasSeries && <SeriesTag links={seriesLinks!} />}
            {seriesChip && !series && !hasSeries && (
              <span className="nw-series-btn" style={{ cursor: "default" }} title={seriesChip.title || undefined}>
                Series · Part {seriesChip.part} of {seriesChip.total}
              </span>
            )}
            {ia && <IaLink ia={ia} />}
          </div>
        )}
      </div>
    </article>
  );
}
