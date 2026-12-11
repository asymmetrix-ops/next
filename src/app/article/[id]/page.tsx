"use client";

import React, { useState, useEffect, useCallback } from "react";
import { sanitizeHtml } from "@/lib/sanitizeHtml";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import Footer from "@/components/Footer";
import { getLastPageEntrySource, getPreviousPagePath, trackKeyAction } from "@/lib/tracking";
import { openArticlePdfWindow } from "@/utils/exportArticlePdf";
import ArticleSeriesNav from "@/components/ArticleSeriesNav";
import {
  ArticleThreadLinks,
  type ArticleThreadLink,
} from "@/components/ArticleThreadLinks";
import {
  ArticleFollowOnLine,
  ArticleStoryBox,
  type ArticleFollowOn,
  type ArticleStory,
} from "@/components/ArticleStory";
import type { ArticleSeries, ContentArticle, ContentCorrection } from "@/types/insightsAnalysis";
import { CountryFlagImg } from "@/components/corporate-events/CorporateEventPartyLink";
import { COUNTRY_FLAG_INLINE_SIZE_PX } from "@/lib/dealRadar";
import { getInsightHqCountryIso2 } from "@/lib/insightCountry";
import {
  formatCorrectionTimestamp,
  getArticleByline,
  getArticleCorrections,
  getLatestCorrection,
  getNewsSubType,
  getRelatedDocumentUrl,
  isArticleBodyEmpty,
  isNewsArticle,
  isPdfRelatedDocument,
} from "@/lib/contentArticleDisplay";
import { TransactionStatusPill } from "@/components/tags/TransactionStatusPill";
import { ArticleCorrectionNotice } from "@/components/ArticleCorrectionNotice";
import { EntityChip } from "@/components/ui/EntityChip";
import { EmbeddedArticlePdf } from "@/components/article/EmbeddedArticlePdf";
import { ArticleImageLightbox } from "@/components/article/ArticleImageLightbox";
import { usePlatformCurrency } from "@/components/providers/PlatformCurrencyProvider";
import { appendPreferredCurrencyIdToSearchParams } from "@/lib/platformCurrency";
import { FinancialsCurrencyToggle } from "@/components/company/FinancialsCurrencyToggle";
import {
  currencyCodeToToggleSymbol,
  type CurrencyDisplayMode,
  type FxToggleConfig,
} from "@/lib/financialsCurrencyToggle";
import { extractCurrencyField } from "@/lib/currencyField";
import { FINANCIAL_METRICS_FIELDS } from "@/lib/financialFieldMaps";
import {
  fetchCompanyFinancialMetricsCard,
  resolveLatestFinancialMetricsRow,
} from "@/lib/companyFinancialMetricsCard";
import {
  COMPANY_TABLE_DATA_URL,
  extractCompanyTableItems,
  formatPlainNumber,
} from "@/lib/companyTableData";
import {
  ARTICLE_TABLE_ALL_COLUMNS,
  type ArticleTableCompanyRow,
} from "@/lib/articleCustomCompanyTableColumns";
import { CustomCompanyTableModal } from "@/components/article/CustomCompanyTableModal";
import { T as REDESIGN_T } from "@/components/redesign/primitives";
import {
  getInsightsTypeTone,
  getNewsSubtypeTone,
  tagColourStyle,
  type EntityKind,
} from "@/lib/tagColors";
import { readLogoFromRecord } from "@/lib/companyLogo";

const ARTICLE_FLAG_SIZE_PX = COUNTRY_FLAG_INLINE_SIZE_PX * 1.5;
const ARTICLE_PAGE_ROOT_CLASS = "ax-article-page";

// Types for the article detail page
/** Transaction comps tab on the article financial card is develop-only for now. */
const SHOW_ARTICLE_TRANSACTION_COMPS = false;

interface ArticleDetail {
  id: number;
  created_at: number;
  Publication_Date: string;
  Headline: string;
  Strapline: string;
  Content_Type?: string;
  content_type?: string;
  News_Sub_Type?: string;
  news_sub_type?: string;
  // Some API variants may nest under Content
  Content?: {
    Content_type?: string;
    Content_Type?: string;
    News_Sub_Type?: string;
    news_sub_type?: string;
  };
  Body: string;
  // New field added to API response (Xano Content table column)
  summary?: unknown;
  sectors: Array<{
    id: number;
    sector_name: string;
    Sector_importance: string;
  }>;
  primary_company?: {
    id: number;
    name: string;
    city: string | null;
    state: string | null;
    country: string | null;
    iso2: string | null;
    iso3: string | null;
    source: string;
  } | null;
  companies_mentioned: Array<{
    id: number;
    name: string;
    path?: string;
    route?: string;
    page_type?: string;
    entity_type?: string;
    type?: string;
    is_investor?: boolean;
    _is_that_investor?: boolean;
    is_advisor?: boolean;
    _is_that_advisor?: boolean;
  }>;
  companies_of_focus?: Array<{
    id: number;
    name: string;
    hq_iso2?: string | null;
    hq_country?: string | null;
    locations_id?: number;
    _locations?: {
      City?: string | null;
      State__Province__County?: string | null;
      Country?: string | null;
      iso2?: string | null;
      iso3?: string | null;
    };
  }>;
  Transaction_status?: string;
  Visibility: string;
  Related_Corporate_Event?: Array<{
    id: number;
    created_at?: number;
    description?: string;
    long_description?: string;
    deal_status?: string;
    announcement_date?: string;
    closed_date?: string;
    deal_type?: string;
    target?: { id?: number; name?: string };
    advisors?: Array<{ _new_company?: { id?: number; name?: string } }>;
    primary_sectors?: Array<{ id?: number; sector_name?: string }>;
    secondary_sectors?: Array<{ id?: number; sector_name?: string }>;
  }>;
  Related_Documents: Array<{
    access: string;
    path: string;
    name: string;
    type: string;
    size: number;
    mime: string;
    meta: {
      validated: boolean;
    };
    url: string;
  }>;
  is_series?: boolean;
  series?: ArticleSeries;
  follow_on?: ArticleFollowOn | null;
  story?: ArticleStory | null;
  /** Tags that open the matching News thread (company, sector, geography, investor). */
  thread_links?: ArticleThreadLink[] | null;
  /** Registry id (key of the investor thread), name and the company id of the profile. */
  investors_of_focus?: Array<{ id: number; name: string; profile_id?: number | null }> | null;
  byline?: string | string[] | null;
  right_to_reply?: boolean;
  corrections?: ContentCorrection[] | null;
}

interface CompanyOfFocusOverview {
  management?: Array<{
    id?: number;
    name?: string;
    job_titles?: string[];
    linkedin_url?: string;
    individual_id?: number;
    status?: string;
  }>;
  hq_location?: {
    id?: number;
    city?: string;
    state_province_county?: string;
    country?: string;
    lat?: string;
    lng?: string;
  };
  year_founded?: number | string | null;
  employee_count?: number | null;
  ownership_type?: string | null;
  investors_owners?: Array<{
    id?: number;
    name?: string;
    url?: string;
  }>;
}

// Shape of a single `company_financial_metrics`-style row, as returned
// inside the `financial_metrics` array of the `aritcle_company_of_focus`
// endpoint. Money fields (`*_m` / `EV`) are already converted to the
// requested `preferred_currency_id`; the `*_reported_*` siblings carry the
// original, native-currency figures (same pattern as the Company Profile's
// financial metrics card — see `extractCurrencyField`/`FINANCIAL_METRICS_FIELDS`).
interface CompanyOfFocusFinancialOverview {
  Revenue_m?: number | string | null;
  Revenue_currency_display?: string | null;
  Revenue_source_label?: string | null;
  Revenue_m_reported_value?: number | string | null;
  Revenue_m_reported_currency_display?: string | null;
  Revenue_m_converted?: boolean | null;

  ARR_m?: number | string | null;
  ARR_currency_display?: string | null;
  ARR_source_label?: string | null;
  ARR_m_reported_value?: number | string | null;
  ARR_m_reported_currency_display?: string | null;
  ARR_m_converted?: boolean | null;

  EBITDA_m?: number | string | null;
  EBITDA_currency_display?: string | null;
  EBITDA_source_label?: string | null;
  EBITDA_m_reported_value?: number | string | null;
  EBITDA_m_reported_currency_display?: string | null;
  EBITDA_m_converted?: boolean | null;

  EV?: number | string | null;
  EV_currency_display?: string | null;
  EV_source_label?: string | null;
  EV_reported_value?: number | string | null;
  EV_reported_currency_display?: string | null;
  EV_converted?: boolean | null;

  Revenue_multiple?: number | string | null;
  Revenue_multiple_source_label?: string | null;
  Rev_Growth_PC?: number | string | null;
  Rev_growth_source_label?: string | null;
  Rule_of_40?: number | string | null;
  Rule_of_40_source_label?: string | null;
}

interface CompanyOfFocusApiItem {
  id: number;
  name: string;
  url?: string;
  description?: string;
  logo?: string;
  linkedin_url?: string;
  // Some API variants return the actual company id separately
  new_company_id?: number;
  company_id?: number;
  company_overview?: CompanyOfFocusOverview;
  financial_overview?: CompanyOfFocusFinancialOverview;
}

// Competitors API response (same payload used on Company Profile page)
interface CompanyCompetitorItem {
  id: number;
  name: string;
  linkedin_logo?: string;
}

interface CompanyCompetitorsResponse {
  peers_and_competitors: CompanyCompetitorItem[];
  potential_acquirers: CompanyCompetitorItem[];
  acquisition_targets: CompanyCompetitorItem[];
}

// Shared styles object
const styles = {
  container: {
    backgroundColor: "var(--t-paper)",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
  maxWidth: {
    padding: "32px",
    display: "flex" as const,
    flexDirection: "column" as const,
    gap: "24px",
  },
  card: {
    backgroundColor: "var(--t-panel)",
    borderRadius: `${REDESIGN_T.rLg}px`,
    border: `1px solid ${REDESIGN_T.divider}`,
    boxShadow:
      "0 1px 3px rgba(16, 28, 70, 0.06), 0 1px 2px rgba(16, 28, 70, 0.04)",
    padding: "32px 24px",
    marginBottom: "0",
  },
  heading: {
    fontSize: "30px",
    fontWeight: "800",
    color: "var(--t-ink)",
    marginBottom: "12px",
    marginTop: "0px",
    lineHeight: "1.2",
    letterSpacing: "-0.028em",
  },
  date: {
    fontSize: "16px",
    color: "var(--t-muted)",
    marginBottom: "24px",
    fontWeight: "500",
  },
  strapline: {
    fontSize: "16px",
    color: "var(--ax-gray-700)",
    lineHeight: "1.55",
    marginBottom: "32px",
    fontStyle: "italic",
  },
  body: {
    fontSize: "14px",
    color: "var(--ax-gray-700)",
    lineHeight: "1.72",
    marginBottom: "32px",
  },
  section: {
    marginBottom: "24px",
  },
  // Main-article prose sub-headings ("Images", "Related Documents") --
  // matches ReportDetail.html's .prose h2 (19px/800/-0.02em).
  sectionTitle: {
    fontSize: "19px",
    fontWeight: "800",
    color: "var(--t-ink)",
    marginTop: "26px",
    marginBottom: "16px",
    paddingBottom: "9px",
    borderBottom: "2px solid var(--t-ink)",
    letterSpacing: "-0.02em",
  },
  // Sidebar card headers ("Published", "Company overview", "Companies",
  // "Sectors", etc.) -- matches ReportDetail.html's .card>header h2
  // (14.5px/700/-0.014em), a distinct, smaller size from the in-article
  // prose headings above.
  cardSectionTitle: {
    fontSize: "14.5px",
    fontWeight: "700",
    color: "var(--t-ink)",
    marginBottom: "16px",
    letterSpacing: "-0.014em",
  },
  tagContainer: {
    display: "flex",
    flexWrap: "wrap" as const,
    gap: "8px",
    marginBottom: "16px",
  },
  tag: {
    display: "inline-flex",
    alignItems: "center",
    height: "24px",
    backgroundColor: "var(--t-azure-soft)",
    border: "1px solid var(--c-line-e2e8fd)",
    color: "var(--ax-cyan-700)",
    padding: "0 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "background-color 0.2s ease",
  },
  companyTag: {
    display: "inline-flex",
    alignItems: "center",
    height: "24px",
    backgroundColor: "var(--t-inset)",
    border: "1px solid var(--t-divider)",
    color: "var(--t-body)",
    padding: "0 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "background-color 0.2s ease",
  },
  sectorTag: {
    display: "inline-flex",
    alignItems: "center",
    height: "24px",
    backgroundColor: "var(--t-lavender-soft)",
    color: "var(--t-lavender)",
    padding: "0 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "600",
  },
  contentTypeRow: {
    marginTop: "-8px",
    marginBottom: "24px",
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap" as const,
    gap: "10px",
  },
  contentTypeBadge: {
    display: "inline-block",
    fontSize: "12px",
    lineHeight: 1,
    color: "var(--ax-cyan-700)",
    backgroundColor: "var(--t-azure-soft)",
    padding: "6px 10px",
    borderRadius: "9999px",
    border: "1px solid var(--t-card-hover-border)",
    fontWeight: 600,
  },
  newsSubTypeBadge: {
    display: "inline-block",
    fontSize: "12px",
    lineHeight: 1,
    color: "var(--ax-gray-700)",
    backgroundColor: "var(--t-paper)",
    padding: "6px 10px",
    borderRadius: "9999px",
    border: "1px solid var(--t-divider)",
    fontWeight: 600,
  },
  transactionStatusBadge: {
    display: "inline-flex",
    alignItems: "center",
    fontSize: "11px",
    lineHeight: 1,
    padding: "6px 12px",
    borderRadius: "9999px",
    fontWeight: 700,
    letterSpacing: "0.03em",
    textTransform: "uppercase" as const,
    backgroundColor: "var(--t-emerald-soft)",
    color: "var(--t-emerald)",
    border: "1.5px solid #17A05C",
    whiteSpace: "nowrap" as const,
  },

  loading: {
    textAlign: "center" as const,
    padding: "40px",
    color: "var(--c-fg-666666)",
    fontSize: "16px",
  },
  error: {
    textAlign: "center" as const,
    padding: "40px",
    color: "var(--t-coral)",
    fontSize: "16px",
  },
  backButton: {
    backgroundColor: "var(--t-panel)",
    color: "var(--ax-gray-700)",
    fontWeight: "600" as const,
    padding: "0 14px 0 11px",
    height: "30px",
    borderRadius: "999px",
    border: "1px solid var(--t-divider)",
    boxShadow: "0 1px 2px rgba(16, 28, 70, 0.05)",
    cursor: "pointer",
    fontSize: "12.5px",
    marginBottom: "14px",
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
  },
};

// Same content type colours as the I&A cards
function contentTypeBadgeStyle(ct: string): React.CSSProperties {
  return { ...styles.contentTypeBadge, ...tagColourStyle(getInsightsTypeTone(ct)) };
}

// Same news subtype colours as the news cards
function newsSubTypeBadgeStyle(subType: string): React.CSSProperties {
  return { ...styles.newsSubTypeBadge, ...tagColourStyle(getNewsSubtypeTone(subType)) };
}

// Chip colour follows the page the mentioned entity links to
function mentionedEntityKind(href: string): EntityKind {
  if (href.startsWith("/advisor/")) return "advisor";
  if (href.startsWith("/investors/")) return "investor";
  return "company";
}

// Safe JSON-or-array parser used for multiple payload shapes
const tryParse = <T,>(val: unknown): T | undefined => {
  if (Array.isArray(val)) return val as unknown as T;
  if (typeof val === "string" && val.trim()) {
    try {
      return JSON.parse(val) as T;
    } catch {
      return undefined;
    }
  }
  return undefined;
};

// Summary is stored with HTML layout in Xano.
// We extract bullet "items" (prefer <li>, fallback to <p>/<div>) so the
// collapsed view can show "first bullet" while expanded shows all.
const extractSummaryItemsFromHtml = (html: string): string[] => {
  const trimmed = (html || "").trim();
  if (!trimmed) return [];

  try {
    // DOMParser is available because this is a client component.
    const parser = new DOMParser();
    const doc = parser.parseFromString(
      `<div id="__summary_root__">${trimmed}</div>`,
      "text/html"
    );
    const root = doc.getElementById("__summary_root__");
    if (!root) return [trimmed];

    const liEls = Array.from(root.querySelectorAll("li"));
    if (liEls.length > 0) {
      return liEls
        .map((li) => (li.innerHTML || "").trim())
        .filter(Boolean);
    }

    const pEls = Array.from(root.querySelectorAll("p"));
    if (pEls.length > 0) {
      return pEls.map((p) => (p.innerHTML || "").trim()).filter(Boolean);
    }

    // Fallback: treat direct children as "items"
    const children = Array.from(root.children);
    if (children.length > 0) {
      return children
        .map((el) => (el.innerHTML || "").trim())
        .filter(Boolean);
    }

    const text = (root.textContent || "").trim();
    return text ? [text] : [];
  } catch {
    return [trimmed];
  }
};

const parseSummaryItems = (val: unknown): string[] => {
  if (val === null || val === undefined) return [];

  // Array: each entry is either HTML string or plain text
  if (Array.isArray(val)) {
    const items = (val as unknown[])
      .map((x) => (typeof x === "string" ? x : String(x)))
      .map((s) => s.trim())
      .filter(Boolean);
    // If someone stored <li>...</li> chunks, extract their inner HTML
    const extracted = items.flatMap((s) =>
      s.includes("<") ? extractSummaryItemsFromHtml(s) : [s]
    );
    return extracted.map((s) => s.trim()).filter(Boolean);
  }

  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return [];

    // If stringified array, prefer that.
    const parsed = tryParse<unknown>(trimmed);
    if (Array.isArray(parsed)) {
      return parseSummaryItems(parsed);
    }

    // Otherwise treat as HTML (preferred) and extract items.
    const htmlItems = extractSummaryItemsFromHtml(trimmed);
    if (htmlItems.length > 0) return htmlItems;

    // Plain text fallback
    return [trimmed];
  }

  return [String(val)];
};

const ArticleDetailPage = () => {
  const params = useParams();
  const router = useRouter();
  const [article, setArticle] = useState<ArticleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [financialTab, setFinancialTab] = useState<"overview" | "comps">(
    "overview"
  );

  // Financial Snapshot — the `aritcle_company_of_focus` endpoint converts
  // money figures server-side to the requested `preferred_currency_id`
  // (platform currency) and also returns the original `*_reported_*`
  // native-currency figures, so the toggle just switches which of those
  // two already-fetched values is shown (no client-side FX math needed).
  const { currency: platformCurrency, currencyId: platformCurrencyId } =
    usePlatformCurrency();
  const [snapshotCurrencyMode, setSnapshotCurrencyMode] =
    useState<CurrencyDisplayMode>("preferred");
  const [companyOfFocus, setCompanyOfFocus] =
    useState<CompanyOfFocusApiItem | null>(null);
  const [companyOfFocusLoading, setCompanyOfFocusLoading] = useState(false);
  const [companyOfFocusCompanyId, setCompanyOfFocusCompanyId] = useState<
    number | null
  >(null);
  const [competitors, setCompetitors] =
    useState<CompanyCompetitorsResponse | null>(null);
  const [competitorsLoading, setCompetitorsLoading] = useState(false);
  const [isCompanyOfFocusFlag, setIsCompanyOfFocusFlag] = useState<
    boolean | null
  >(null);
  // Guard against rare runtime cases where search params may be unavailable during hydration
  const searchParams = useSearchParams() as unknown as {
    get?: (key: string) => string | null;
  } | null;
  const fromHome = (searchParams?.get?.("from") ?? "") === "home";

  const articleId = String((params as Record<string, unknown>)?.id || "");

  // News: where the user came from, reported once per opened article.
  const openedTrackedRef = React.useRef("");
  useEffect(() => {
    if (!article || openedTrackedRef.current === articleId) return;
    if (!isNewsArticle(article as unknown as ContentArticle)) return;
    openedTrackedRef.current = articleId;
    const entry = getLastPageEntrySource();
    const source =
      getPreviousPagePath().startsWith("/news")
        ? "news_page"
        : fromHome || entry === "dashboard"
        ? "dashboard"
        : entry === "daily_email"
          ? "email"
          : entry === "company_profile"
            ? "company_profile"
            : entry === "left_menu" || entry === "other_section"
              ? "ia_page"
              : "other";
    trackKeyAction({
      section: "news",
      action: "article_opened",
      actionDetail: source,
      targetType: "article",
      targetId: articleId,
    });
  }, [article, articleId, fromHome]);
  const ENABLE_PDF_EXPORT = true;
  const [showGenerateTableModal, setShowGenerateTableModal] = useState(false);
  const [tableLoading, setTableLoading] = useState(false);
  const [tableRows, setTableRows] = useState<ArticleTableCompanyRow[]>([]);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<Set<number>>(
    new Set()
  );
  const [selectedColumnKeys, setSelectedColumnKeys] = useState<Set<string>>(
    new Set(ARTICLE_TABLE_ALL_COLUMNS.map((c) => c.key))
  );

  // Mentioned entities can be companies, investors or advisors; link each to
  // its own page type rather than always /company/{id}.
  const getMentionedEntityHref = (
    entity: ArticleDetail["companies_mentioned"][number]
  ): string => {
    const hint = [
      entity.path,
      entity.route,
      entity.page_type,
      entity.entity_type,
      entity.type,
    ]
      .map((v) => String(v ?? "").toLowerCase())
      .join(" ");
    const isAdvisorFromEvents = (article?.Related_Corporate_Event || []).some(
      (ev) => (ev.advisors || []).some((a) => a._new_company?.id === entity.id)
    );
    if (
      entity.is_advisor ||
      entity._is_that_advisor ||
      hint.includes("advisor") ||
      isAdvisorFromEvents
    ) {
      return `/advisor/${entity.id}`;
    }
    if (
      entity.is_investor ||
      entity._is_that_investor ||
      hint.includes("investor")
    ) {
      return `/investors/${entity.id}`;
    }
    return `/company/${entity.id}`;
  };

  const fetchArticle = async () => {
    try {
      setLoading(true);
      setError(null);

      const token = localStorage.getItem("asymmetrix_auth_token");
      if (!token) {
        setError("Authentication required");
        return;
      }

      const response = await fetch(
        `https://xdil-abvj-o7rq.e2.xano.io/api:Z3F6JUiu:develop/content/${articleId}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const json: unknown = await response.json();
      const raw = (Array.isArray(json) ? (json[0] as unknown) : json) as
        | ArticleDetail
        | undefined;
      if (!raw || typeof raw !== "object") {
        setError("Article not found");
        return;
      }
      const normalized = {
        ...raw,
        sectors:
          tryParse<
            Array<{
              id: number;
              sector_name: string;
              Sector_importance: string;
            }>
          >(raw.sectors) || [],
        companies_mentioned:
          tryParse<ArticleDetail["companies_mentioned"]>(
            raw.companies_mentioned
          ) || [],
        companies_of_focus:
          tryParse<
            Array<{
              id: number;
              name: string;
              hq_iso2?: string | null;
              hq_country?: string | null;
              locations_id?: number;
              _locations?: {
                City?: string | null;
                State__Province__County?: string | null;
                Country?: string | null;
                iso2?: string | null;
                iso3?: string | null;
              };
            }>
          >(raw.companies_of_focus) ||
          (Array.isArray(raw.companies_of_focus) ? raw.companies_of_focus : []),
        Related_Corporate_Event:
          tryParse<
            Array<{
              id: number;
              created_at?: number;
              description?: string;
              long_description?: string;
              deal_status?: string;
              announcement_date?: string;
              closed_date?: string;
              deal_type?: string;
              target?: { id?: number; name?: string };
              advisors?: Array<{
                _new_company?: { id?: number; name?: string };
              }>;
              primary_sectors?: Array<{ id?: number; sector_name?: string }>;
              secondary_sectors?: Array<{ id?: number; sector_name?: string }>;
            }>
          >(raw.Related_Corporate_Event) || [],
        Related_Documents: (
          tryParse<
            Array<{
              access: string;
              path: string;
              name: string;
              type: string;
              size: number;
              mime: string;
              meta: { validated: boolean };
              url: string;
            }>
          >(raw.Related_Documents) || []
        )
          .filter(Boolean)
          .map((d) => ({ ...d, url: getRelatedDocumentUrl(d) })),
        byline:
          tryParse<string | string[] | Array<string | string[]>>(raw.byline) ??
          raw.byline,
      } as ArticleDetail;

      setArticle(normalized);
    } catch (error) {
      console.error("Error fetching article:", error);
      setError(
        error instanceof Error ? error.message : "Failed to fetch article"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (articleId) {
      setSummaryOpen(true);
      setFinancialTab("overview");
      fetchArticle();
    }
  }, [articleId]);

  // Fetch Company_of_Focus details for Company Analysis & Executive Interview content
  useEffect(() => {
    const fetchCompanyOfFocus = async () => {
      if (!article) {
        setCompanyOfFocus(null);
        setCompanyOfFocusCompanyId(null);
        setCompetitors(null);
        setIsCompanyOfFocusFlag(null);
        return;
      }

      const contentType = (
        article.Content_Type ||
        article.content_type ||
        article.Content?.Content_type ||
        article.Content?.Content_Type ||
        ""
      ).trim();

      const isCompanyAnalysisOrExecInterview = /^(company\s*analysis|executive\s*interview|news)$/i.test(
        contentType
      );

      // The /content payload doesn't reliably carry Company_of_Focus (News
      // items don't), so let the company_of_focus endpoint decide; it returns
      // an empty list when nothing is tagged.
      if (!isCompanyAnalysisOrExecInterview) {
        setCompanyOfFocus(null);
        setCompanyOfFocusCompanyId(null);
        setCompetitors(null);
        setIsCompanyOfFocusFlag(null);
        return;
      }

      try {
        setCompanyOfFocusLoading(true);

        const token = localStorage.getItem("asymmetrix_auth_token");
        if (!token) {
          return;
        }

        const companyOfFocusParams = new URLSearchParams({
          content_id: articleId,
        });
        appendPreferredCurrencyIdToSearchParams(
          companyOfFocusParams,
          platformCurrencyId
        );

        const response = await fetch(
          `https://xdil-abvj-o7rq.e2.xano.io/api:Z3F6JUiu:develop/aritcle_company_of_focus?${companyOfFocusParams.toString()}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const json: unknown = await response.json();
        const arr = Array.isArray(json) ? json : [];
        const rawItem = (arr[0] ?? null) as
          | {
              id?: number;
              name?: string;
              url?: string;
              description?: string;
              logo?: string;
              linkedin_url?: string;
              company_overview?: unknown;
              // The endpoint now returns financials as a `financial_metrics`
              // array (one `company_financial_metrics` row) rather than a
              // single `financial_overview` object.
              financial_metrics?: unknown;
            }
          | null;

        if (!rawItem) {
          setCompanyOfFocus(null);
          setCompanyOfFocusCompanyId(null);
          return;
        }

        const overview =
          typeof rawItem.company_overview === "string"
            ? tryParse<CompanyOfFocusOverview>(rawItem.company_overview)
            : (rawItem.company_overview as CompanyOfFocusOverview | undefined);

        const financialMetricsRows =
          tryParse<CompanyOfFocusFinancialOverview[]>(
            rawItem.financial_metrics
          ) ?? [];
        // Latest-year row first when more than one is returned.
        const financial = financialMetricsRows[financialMetricsRows.length - 1];

        const coFocusCompanyIdCandidate =
          (rawItem as unknown as { new_company_id?: unknown })?.new_company_id ??
          (rawItem as unknown as { company_id?: unknown })?.company_id ??
          rawItem.id;
        const coFocusCompanyId =
          typeof coFocusCompanyIdCandidate === "number" &&
          Number.isFinite(coFocusCompanyIdCandidate) &&
          coFocusCompanyIdCandidate > 0
            ? coFocusCompanyIdCandidate
            : null;
        setCompanyOfFocusCompanyId(coFocusCompanyId);

        // Use the same source + latest-year selection as the Company Profile
        // (`company_financial_metrics`), so the figures match; fall back to
        // the endpoint's own row only if that returns nothing.
        let profileFinancial: CompanyOfFocusFinancialOverview | undefined;
        if (coFocusCompanyId) {
          try {
            const card = await fetchCompanyFinancialMetricsCard(
              coFocusCompanyId,
              platformCurrencyId
            );
            const latest = resolveLatestFinancialMetricsRow(card.metricsRows);
            if (latest) {
              profileFinancial =
                latest as unknown as CompanyOfFocusFinancialOverview;
            }
          } catch (e) {
            console.error("Error fetching company financial metrics:", e);
          }
        }

        setCompanyOfFocus({
          id: rawItem.id ?? 0,
          name: rawItem.name || "",
          url: rawItem.url || "",
          description: rawItem.description || "",
          logo: rawItem.logo || "",
          linkedin_url: rawItem.linkedin_url || "",
          new_company_id:
            typeof (rawItem as unknown as { new_company_id?: unknown })
              ?.new_company_id === "number"
              ? (rawItem as unknown as { new_company_id: number }).new_company_id
              : undefined,
          company_id:
            typeof (rawItem as unknown as { company_id?: unknown })?.company_id ===
            "number"
              ? (rawItem as unknown as { company_id: number }).company_id
              : undefined,
          company_overview: overview,
          financial_overview: profileFinancial ?? financial,
        });
      } catch (err) {
        console.error("Error fetching company of focus:", err);
      } finally {
        setCompanyOfFocusLoading(false);
      }
    };

    fetchCompanyOfFocus();
  }, [article, articleId, platformCurrencyId]);

  // Fetch competitors for Company Analysis using Company of Focus id
  useEffect(() => {
    const fetchCompetitors = async () => {
      if (!article || !companyOfFocusCompanyId) {
        setCompetitors(null);
        setIsCompanyOfFocusFlag(null);
        return;
      }

      const ct = (
        article.Content_Type ||
        article.content_type ||
        article.Content?.Content_type ||
        article.Content?.Content_Type ||
        ""
      ).trim();

      const isCompanyAnalysis = /^company\s*analysis$/i.test(ct);
      if (!isCompanyAnalysis) {
        setCompetitors(null);
        setIsCompanyOfFocusFlag(null);
        return;
      }

      try {
        setCompetitorsLoading(true);
        const token = localStorage.getItem("asymmetrix_auth_token");
        if (!token) {
          setCompetitors(null);
          setIsCompanyOfFocusFlag(null);
          return;
        }

        const headers: Record<string, string> = {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        };

        const normalizeCompetitorArray = (raw: unknown): CompanyCompetitorItem[] => {
          if (Array.isArray(raw)) return raw as CompanyCompetitorItem[];
          if (typeof raw !== "string") return [];
          const trimmed = raw.trim();
          if (!trimmed) return [];
          const tryJson = (t: string): unknown => {
            try {
              return JSON.parse(t.replace(/\\u0022/g, '"'));
            } catch {
              return null;
            }
          };
          const first = tryJson(trimmed);
          if (Array.isArray(first)) return first as CompanyCompetitorItem[];
          if (typeof first === "string") {
            const second = tryJson(first);
            if (Array.isArray(second)) return second as CompanyCompetitorItem[];
          }
          return [];
        };

        const params = new URLSearchParams();
        params.append("new_company_id", String(companyOfFocusCompanyId));
        const res = await fetch(
          `https://xdil-abvj-o7rq.e2.xano.io/api:GYQcK4au:develop/get_company_competitors?${params.toString()}`,
          { method: "GET", headers, credentials: "include" }
        );

        if (!res.ok) {
          setCompetitors(null);
          setIsCompanyOfFocusFlag(null);
          return;
        }

        const data = await res.json();
        const payload = Array.isArray(data) ? data[0] : data;
        if (!payload || typeof payload !== "object") {
          setCompetitors(null);
          setIsCompanyOfFocusFlag(null);
          return;
        }

        const focusFlag = (payload as { is_company_of_focus?: unknown })
          ?.is_company_of_focus;
        setIsCompanyOfFocusFlag(focusFlag === true);

        setCompetitors({
          peers_and_competitors: normalizeCompetitorArray(
            (payload as { peers_and_competitors?: unknown }).peers_and_competitors
          ),
          potential_acquirers: normalizeCompetitorArray(
            (payload as { potential_acquirers?: unknown }).potential_acquirers
          ),
          acquisition_targets: normalizeCompetitorArray(
            (payload as { acquisition_targets?: unknown }).acquisition_targets
          ),
        });
      } catch (err) {
        console.error("Error fetching competitors:", err);
        setCompetitors(null);
        setIsCompanyOfFocusFlag(null);
      } finally {
        setCompetitorsLoading(false);
      }
    };

    fetchCompetitors();
  }, [article, companyOfFocusCompanyId]);

  const formatDate = (dateString: string) => {
    if (!dateString) return "-";
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return "Invalid date";
    }
  };

  // Navigation now handled via <Link> elements to allow right-click/middle-click open in new tabs

  // Robust sector id extraction in case backend changes keys
  const getSectorId = (sector: unknown): number | undefined => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const s = sector as any;
    const candidate = s?.id ?? s?.sector_id ?? s?.Sector_id;
    if (typeof candidate === "number") return candidate;
    if (typeof candidate === "string") {
      const parsed = parseInt(candidate, 10);
      return Number.isFinite(parsed) ? parsed : undefined;
    }
    return undefined;
  };

  // Sector navigation handled via <Link> elements

  // News and Insights & Analysis share this page (emails deep-link here), so
  // the back link / nav highlight follow the article's content type.
  const articleIsNews = article
    ? isNewsArticle(article as unknown as ContentArticle)
    : false;
  const handleBackClick = () => {
    router.push(articleIsNews ? "/news" : "/insights-analysis");
  };

  // The server-side metadata can't read the article when the auth cookie is
  // missing and falls back to "Insights & Analysis | Asymmetrix"; correct the
  // tab title for News once the article's content type is known client-side.
  useEffect(() => {
    if (!articleIsNews || typeof document === "undefined") return;
    if (/^Insights & Analysis/i.test(document.title)) {
      document.title = "News | Asymmetrix";
    }
  }, [articleIsNews, article]);

  // Utilities to embed image attachments within the body content
  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const buildFigureHtml = (url: string, name: string) =>
    `<figure class="article-inline-image"><img src="${escapeHtml(
      url
    )}" alt="${escapeHtml(name)}" /><figcaption>${escapeHtml(
      name
    )}</figcaption></figure>`;

  // The CMS tags dynamic entities (companies, investors, etc.) inside the
  // body/summary HTML by prefixing their linked label with "@" (e.g.
  // <a href="...">@LSEG</a>). That "@" is only an authoring marker — it
  // should never be shown to readers, so strip it from the start of any
  // link's visible text right before rendering.
  const stripEntityTagMarker = (html: string): string =>
    html ? html.replace(/(<a\b[^>]*>)(\s|&nbsp;)*@/gi, "$1") : html;

  // Replace placeholders like <image_1>, <image_2> with corresponding image attachments
  const replaceImagePlaceholders = (
    bodyHtml: string,
    imageDocs: Array<{ url: string; name: string }>
  ): { html: string; usedIndices: Set<number> } => {
    const used = new Set<number>();
    if (!bodyHtml) return { html: "", usedIndices: used };
    if (!imageDocs || imageDocs.length === 0)
      return { html: bodyHtml, usedIndices: used };

    const placeholderRegex = /<image_(\d+)>/gi; // 1-based index
    const replaced = bodyHtml.replace(placeholderRegex, (_match, p1) => {
      const idx = parseInt(p1, 10) - 1;
      if (Number.isNaN(idx) || idx < 0 || idx >= imageDocs.length) {
        // Leave placeholder unchanged if out of range
        return _match;
      }
      used.add(idx);
      const doc = imageDocs[idx] as { url?: string; name?: string } | undefined;
      if (!doc || !doc.url) {
        return _match;
      }
      return buildFigureHtml(doc.url, doc.name || "");
    });

    return { html: replaced, usedIndices: used };
  };

  const injectImagesIntoBody = (
    bodyHtml: string,
    attachments: Array<{
      url: string;
      name: string;
      mime?: string;
      type?: string;
    }>
  ): { html: string; injected: boolean } => {
    if (!bodyHtml) return { html: "", injected: false };
    const imageDocs = (attachments || []).filter(isImageDoc);
    if (imageDocs.length === 0) return { html: bodyHtml, injected: false };

    // Split by paragraph closing tags to place images between paragraphs
    const parts = bodyHtml.split(/<\/p>/i);
    const paragraphCount = Math.max(parts.length - 1, 0);

    if (paragraphCount <= 0) {
      // No clear paragraphs; append all images at the end of the body
      const figures = imageDocs
        .filter(Boolean)
        .map((doc) =>
          doc && (doc as { url?: string; name?: string }).url
            ? buildFigureHtml(
                (doc as { url: string }).url,
                (doc as { name?: string }).name || ""
              )
            : ""
        )
        .filter(Boolean)
        .join("");
      return { html: `${bodyHtml}${figures}`, injected: true };
    }

    // Distribute images as evenly as possible across paragraphs
    const insertionMap = new Map<number, number>(); // paragraphIndex -> imageIndex
    let lastPos = -1;
    for (let i = 0; i < imageDocs.length; i++) {
      let pos =
        Math.floor(((i + 1) * paragraphCount) / (imageDocs.length + 1)) - 1;
      pos = Math.max(0, Math.min(paragraphCount - 1, pos));
      if (pos <= lastPos) pos = Math.min(paragraphCount - 1, lastPos + 1);
      insertionMap.set(pos, i);
      lastPos = pos;
      if (lastPos >= paragraphCount - 1 && i < imageDocs.length - 1) break;
    }

    let result = "";
    for (let p = 0; p < parts.length; p++) {
      const segment = parts[p];
      if (p < paragraphCount) {
        result += `${segment}</p>`;
        if (insertionMap.has(p)) {
          const imgIdx = insertionMap.get(p)!;
          const doc = imageDocs[imgIdx] as
            | { url?: string; name?: string }
            | undefined;
          if (doc && doc.url) {
            result += buildFigureHtml(doc.url, doc.name || "");
          }
        }
      } else {
        // Remainder (after the last </p>)
        result += segment;
      }
    }

    return { html: result, injected: true };
  };

  const isImageDoc = (doc: {
    mime?: string;
    type?: string;
    url: string;
    name: string;
  }) => {
    if (!doc) return false;
    if (doc.mime && doc.mime.startsWith("image/")) return true;
    if (doc.type && doc.type.startsWith("image/")) return true;
    const nameOrUrl = `${doc.name || ""} ${doc.url || ""}`;
    return /(\.(png|jpe?g|gif|webp|svg))($|\?)/i.test(nameOrUrl);
  };

  const isAudioDoc = (doc: {
    mime?: string;
    type?: string;
    url?: string;
    name?: string;
  }) => {
    if (!doc) return false;
    if (doc.mime && doc.mime.startsWith("audio/")) return true;
    if (doc.type && doc.type.toLowerCase().startsWith("audio")) return true;
    const nameOrUrl = `${doc.name || ""} ${doc.url || ""}`;
    return /\.(mp3|m4a|wav|ogg|aac|flac)($|\?)/i.test(nameOrUrl);
  };

  const getRenderableAttachmentDocs = (
    docs: ArticleDetail["Related_Documents"] | undefined,
    kind: "image" | "document"
  ) => {
    const withUrl = (docs || []).filter(Boolean).filter((d) => Boolean(d.url));
    return kind === "image"
      ? withUrl.filter(isImageDoc)
      : withUrl.filter((d) => !isImageDoc(d));
  };

  /** Find a PDF attachment to embed inline when the article Body is empty. */
  const getEmbeddablePdfDoc = (
    docs: ArticleDetail["Related_Documents"] | undefined,
    bodyText: string | undefined
  ) => {
    if (!isArticleBodyEmpty(bodyText)) return undefined;
    return (docs || [])
      .filter(Boolean)
      .filter((d) => !isImageDoc(d))
      .find((d) => isPdfRelatedDocument(d) && getRelatedDocumentUrl(d));
  };

  const formatCompanyOfFocusYearFounded = (candidate: unknown): string => {
    if (candidate === null || candidate === undefined) return "-";
    const n = Number(candidate);
    const currentYear = new Date().getFullYear();
    if (Number.isFinite(n) && n >= 1800 && n <= currentYear) {
      return String(n);
    }
    return "-";
  };

  const formatMultiple = (value: unknown): string => {
    if (value === null || value === undefined || value === "") {
      return "-";
    }
    const num = Number(value);
    if (!Number.isFinite(num)) return "-";
    const rounded = Math.round(num * 10) / 10;
    return `${rounded.toLocaleString()}x`;
  };

  const formatPercent = (value: unknown): string => {
    if (value === null || value === undefined || value === "") {
      return "-";
    }
    const num = Number(value);
    if (!Number.isFinite(num)) return "-";
    return `${Math.round(num)}%`;
  };

  // Visible "Source" table cell text.
  const getFinancialSourceLabel = (source?: string | null): string => {
    const trimmed = (source || "").toString().trim();
    return trimmed || "-";
  };

  /** Formats a value with an arbitrary ISO currency code (the reported
   * figure's native currency isn't limited to the platform's USD/GBP/EUR
   * set), falling back to a plain number if the code isn't formattable. */
  const formatWithCurrencyCode = (value: number, code: string): string => {
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: code.trim().toUpperCase(),
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(value);
    } catch {
      return formatPlainNumber(value);
    }
  };

  /** Money formatter for the Financial Snapshot card — picks the preferred
   * (platform-currency, already converted) or reported (native-currency)
   * value/currency pair extracted via `extractCurrencyField`, depending on
   * the toggle mode. No client-side FX conversion needed; both figures
   * come straight from the API. */
  const formatSnapshotMoney = (
    field: ReturnType<typeof extractCurrencyField> | null,
    mode: CurrencyDisplayMode
  ): string => {
    if (!field) return "-";
    const value = mode === "native" ? field.reportedValue : field.preferredValue;
    if (value === null || value === undefined) return "-";
    const currency =
      (mode === "native" ? field.reportedCurrency : field.preferredCurrency) ||
      field.preferredCurrency ||
      null;
    if (!currency) return formatPlainNumber(value);
    return formatWithCurrencyCode(value, currency);
  };

  const toDisplayString = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    if (typeof value === "number") {
      return Number.isFinite(value) ? value.toLocaleString("en-US") : "";
    }
    if (typeof value === "string") return value.trim();
    if (Array.isArray(value)) {
      return value.map((v) => toDisplayString(v)).filter(Boolean).join(", ");
    }
    if (typeof value === "object") {
      const obj = value as Record<string, unknown>;
      if (typeof obj.name === "string") return obj.name.trim();
    }
    return String(value).trim();
  };

  const normalizeWebsite = (raw: string): string => {
    const trimmed = (raw || "").trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  };

  const getTableCellValue = (row: ArticleTableCompanyRow, key: string): string => {
    const raw = (row as unknown as Record<string, unknown>)[key];
    const v =
      typeof raw === "string" ? raw.trim() : toDisplayString(raw).trim();
    if (!v || v === "-") return "-";
    return v;
  };

  const parseMaybeSetLikeList = (value: unknown): string[] => {
    if (value === null || value === undefined) return [];
    if (typeof value === "object" && !Array.isArray(value)) {
      const vals = Object.values(value as Record<string, unknown>)
        .flatMap((v) => {
          if (v === null || v === undefined) return [];
          if (typeof v === "object" && !Array.isArray(v)) {
            return Object.values(v as Record<string, unknown>).map((x) =>
              toDisplayString(x)
            );
          }
          return [toDisplayString(v)];
        })
        .map((s) => s.trim())
        .filter(Boolean);
      return Array.from(new Set(vals));
    }
    if (Array.isArray(value)) {
      return value.map((v) => toDisplayString(v)).filter(Boolean);
    }
    const text = toDisplayString(value);
    if (!text || text === "{}" || text === "[]") return [];
    const parsed = tryParse<unknown>(text);
    if (Array.isArray(parsed)) {
      return parsed.map((v) => toDisplayString(v)).filter(Boolean);
    }
    const setLike = text
      .replace(/^\{/, "")
      .replace(/\}$/, "")
      .split(",")
      .map((x) => x.replace(/^["']|["']$/g, "").trim())
      .filter(Boolean);
    if (setLike.length === 0) return [];
    return setLike;
  };

  const mapCompanyTableApiRow = (row: Record<string, unknown>): ArticleTableCompanyRow => {
      const id = Number(row.id) || 0;
      const primarySectors = parseMaybeSetLikeList(row.primary_sector_names).join(", ");
      const secondarySectors = parseMaybeSetLikeList(row.secondary_sector_names).join(", ");
      const investorNames = parseMaybeSetLikeList(row.investor_names).join(", ");
      const hqLocation = [
        toDisplayString(row.hq_city),
        toDisplayString(row.hq_state),
        toDisplayString(row.hq_country),
      ]
        .filter(Boolean)
        .join(", ");

      const na = (s: string) => (s.trim() ? s : "-");
      const urlRaw = normalizeWebsite(toDisplayString(row.url));

      return {
        id,
        name: toDisplayString(row.name) || `Company ${id}`,
        logo: readLogoFromRecord(row),
        url: na(urlRaw),
        loc: na(hqLocation),
        year_founded: formatCompanyOfFocusYearFounded(
          row.year_founded_label ?? row.year_founded
        ),
        primary_sectors: na(primarySectors),
        secondary_sectors: na(secondarySectors),
        ownership: na(toDisplayString(row.ownership_type || row.ownership_status)),
        investors: na(investorNames),
        li_emp: formatPlainNumber(
          row.linkedin_employee as number | string | null | undefined
        ),
        li_growth_pc: formatPercent(row.linkedin_growth_1y_pct),
        revenue_m: formatPlainNumber(row.Revenue_m as number | string | null | undefined),
        arr_m: formatPlainNumber(row.ARR_m as number | string | null | undefined),
        ebitda_m: formatPlainNumber(row.EBITDA_m as number | string | null | undefined),
        ebit_m: formatPlainNumber(row.EBIT_m as number | string | null | undefined),
        ev: formatPlainNumber(row.EV as number | string | null | undefined),
        arr_pc: formatPercent(row.ARR_pc),
        churn_pc: formatPercent(row.Churn_pc),
        grr_pc: formatPercent(row.GRR_pc),
        nrr: formatPercent(row.NRR),
        upsell_pc: formatPercent(row.Upsell_pc),
        cross_sell_pc: formatPercent(row.Cross_sell_pc),
        price_increase_pc: formatPercent(row.Price_increase_pc),
        rev_expansion_pc: formatPercent(row.Rev_expansion_pc),
        new_client_growth_pc: formatPercent(row.New_client_growth_pc),
        rev_growth_pc: formatPercent(row.Rev_Growth_PC),
        ebitda_margin: formatPercent(row.EBITDA_margin),
        rule_of_40: formatPlainNumber(
          row.Rule_of_40 as number | string | null | undefined
        ),
        revenue_multiple: formatMultiple(row.Revenue_multiple),
        no_of_clients: formatPlainNumber(
          row.No_of_Clients as number | string | null | undefined
        ),
        rev_per_client: formatPlainNumber(
          row.Rev_per_client as number | string | null | undefined
        ),
        no_employees: formatPlainNumber(
          row.No_Employees as number | string | null | undefined
        ),
        rev_per_employee: formatPlainNumber(
          row.Revenue_per_employee as number | string | null | undefined
        ),
      };
  };

  const handleOpenGenerateTable = useCallback(async () => {
    if (!article) return;
    setShowGenerateTableModal(true);
    setTableLoading(true);

    try {
      const ids = new Set<number>();
      (article.companies_mentioned || []).forEach((c) => {
        if (typeof c.id === "number" && c.id > 0) ids.add(c.id);
      });
      if (companyOfFocusCompanyId && companyOfFocusCompanyId > 0) {
        ids.add(companyOfFocusCompanyId);
      }

      const idList = Array.from(ids);
      const token = localStorage.getItem("asymmetrix_auth_token");
      if (!token || idList.length === 0) {
        setTableRows([]);
        setSelectedCompanyIds(new Set());
        return;
      }

      const params = new URLSearchParams();
      params.append("company_ids", JSON.stringify(idList));
      const response = await fetch(
        `${COMPANY_TABLE_DATA_URL}?${params.toString()}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to load table data: ${response.status}`);
      }

      const payload = (await response.json()) as unknown;
      const rows = extractCompanyTableItems(payload)
        .map((item) => mapCompanyTableApiRow(item))
        .filter((r) => r.id > 0);

      setTableRows(rows);
      setSelectedCompanyIds(new Set(rows.map((r) => r.id)));
    } catch (err) {
      console.error("[Custom Company Table] Failed to load table data:", err);
      setTableRows([]);
      setSelectedCompanyIds(new Set());
    } finally {
      setTableLoading(false);
    }
  }, [article, companyOfFocusCompanyId]);

  const handleExportTableCsv = () => {
    const activeRows = tableRows.filter((r) => selectedCompanyIds.has(r.id));
    const columnsByKey = new Map(ARTICLE_TABLE_ALL_COLUMNS.map((c) => [c.key, c]));
    const activeColumns = Array.from(selectedColumnKeys).flatMap((key) => {
      const col = columnsByKey.get(key);
      return col ? [col] : [];
    });
    if (!activeRows.length || !activeColumns.length) return;

    const sanitizeFilenamePart = (input: string): string => {
      // Avoid Windows reserved characters and control chars. Also avoid trailing dots/spaces.
      const cleaned = String(input || "")
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .replace(/[\\/:*?"<>|]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/[. ]+$/g, "")
        .trim();
      return cleaned.slice(0, 160) || "Export";
    };

    const escapeCsv = (value: string) => `"${String(value || "").replace(/"/g, '""')}"`;
    const header = [
      escapeCsv("Company Name"),
      escapeCsv("Company Profile URL"),
      ...activeColumns.map((c) => escapeCsv(c.label)),
    ].join(",");
    const lines = activeRows.map((row) =>
      [
        escapeCsv(row.name),
        escapeCsv(`https://www.asymmetrixintelligence.com/company/${row.id}`),
        ...activeColumns.map((col) => escapeCsv(getTableCellValue(row, col.key))),
      ].join(",")
    );
    const csv = [header, ...lines].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Asymmetrix - Company Data - ${sanitizeFilenamePart(article?.Headline || "")}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <AppShell>
      <div className={ARTICLE_PAGE_ROOT_CLASS} style={styles.container}>
        <div style={styles.maxWidth}>
          <div style={styles.loading}>Loading article...</div>
        </div>
        <Footer />
      </div>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
      <div className={ARTICLE_PAGE_ROOT_CLASS} style={styles.container}>
        <div style={styles.maxWidth}>
          <div style={styles.error}>
            {fromHome
              ? "Reach out for access to our research on the Data & Analytics sector"
              : `Error: ${error}`}
          </div>
        </div>
        <Footer />
      </div>
      </AppShell>
    );
  }

  if (!article) {
    return (
      <AppShell>
      <div className={ARTICLE_PAGE_ROOT_CLASS} style={styles.container}>
        <div style={styles.maxWidth}>
          <div style={styles.error}>
            {fromHome
              ? "Reach out for access to our research on the Data & Analytics sector"
              : "Article not found"}
          </div>
        </div>
        <Footer />
      </div>
      </AppShell>
    );
  }

  const ctForSidebar = (
    article.Content_Type ||
    article.content_type ||
    article.Content?.Content_type ||
    article.Content?.Content_Type ||
    ""
  ).trim();
  const isCompanyAnalysis = /^company\s*analysis$/i.test(ctForSidebar);
  const hasCompetitorsData = Boolean(
    competitors &&
      ((competitors.peers_and_competitors || []).length > 0 ||
        (competitors.potential_acquirers || []).length > 0 ||
        (competitors.acquisition_targets || []).length > 0)
  );
  const showMarketLandscape = isCompanyAnalysis && hasCompetitorsData;
  const peersTitle =
    isCompanyOfFocusFlag === true ? "Peers & Competitors" : "Market Landscape";

  const canOpenCompanyTable =
    Boolean(
      (article.companies_mentioned && article.companies_mentioned.length > 0) ||
        (companyOfFocusCompanyId != null && companyOfFocusCompanyId > 0)
    );
  const hqCountryIso2 = getInsightHqCountryIso2(article);
  const contentArticle = article as unknown as ContentArticle;
  const isNews = isNewsArticle(contentArticle);
  const byline = getArticleByline(article);
  const corrections = getArticleCorrections(contentArticle);
  const latestCorrection = getLatestCorrection(contentArticle);

  return (
    <AppShell activeSection={isNews ? "news" : undefined}>
    <div className={ARTICLE_PAGE_ROOT_CLASS} style={styles.container}>
      <div style={styles.maxWidth}>
        <button onClick={handleBackClick} style={styles.backButton}>
          ← Back to {isNews ? "News" : "Insights & Analysis"}
        </button>

        <div className="article-layout">
          {/* Left: Main body (2/3) */}
          <div style={styles.card} className="article-main">
            {article.is_series && article.series && (
              <ArticleSeriesNav
                series={article.series}
                currentArticleId={article.id}
                placement="top"
              />
            )}

            <ArticleFollowOnLine followOn={article.follow_on} />
            <ArticleStoryBox story={article.story} />

            {/* Article Header */}
            <h1
              style={{
                ...styles.heading,
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              {article.Headline}
              {hqCountryIso2 ? (
                <CountryFlagImg iso2={hqCountryIso2} size={ARTICLE_FLAG_SIZE_PX} />
              ) : null}
            </h1>
            {article.Transaction_status && (
              <div style={{ marginBottom: 16 }}>
                <TransactionStatusPill status={article.Transaction_status} />
              </div>
            )}
            <p style={styles.strapline}>{article.Strapline}</p>
            {corrections.length > 0 ? (
              <ArticleCorrectionNotice corrections={corrections} variant="banner" />
            ) : null}
            {(() => {
              const ct = (
                article.Content_Type ||
                article.content_type ||
                article.Content?.Content_type ||
                article.Content?.Content_Type ||
                ""
              ).trim();
              const newsSubType = getNewsSubType(article);
              if (!ct && !newsSubType) return null;
              return (
                <div style={styles.contentTypeRow}>
                  {ct ? (
                    <span style={contentTypeBadgeStyle(ct)}>{ct}</span>
                  ) : null}
                  {newsSubType ? (
                    <span style={newsSubTypeBadgeStyle(newsSubType)}>{newsSubType}</span>
                  ) : null}
                </div>
              );
            })()}
            {isNews && byline ? (
              <p
                style={{
                  fontSize: 16,
                  color: "var(--t-muted)",
                  marginTop: -16,
                  marginBottom: 24,
                  fontStyle: "italic",
                }}
              >
                {byline}
              </p>
            ) : null}

            {/* Audio player (audio attachments) */}
            {(() => {
              const audioDocs = (article.Related_Documents || [])
                .filter(Boolean)
                .filter((d) => Boolean(d.url) && isAudioDoc(d));
              if (!audioDocs.length) return null;
              return (
                <div style={{ marginBottom: 24, display: "flex", flexDirection: "column", gap: 12 }}>
                  {audioDocs.map((doc, index) => (
                    <div key={`${doc.url}-${index}`}>
                      {audioDocs.length > 1 && doc.name ? (
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--t-muted)", marginBottom: 6 }}>
                          {doc.name}
                        </div>
                      ) : null}
                      <audio
                        controls
                        preload="metadata"
                        src={doc.url}
                        style={{ width: "100%" }}
                      >
                        Your browser does not support the audio element.
                      </audio>
                    </div>
                  ))}
                </div>
              );
            })()}

            {/* Summary (collapsible) */}
            {(() => {
              // Summary stored as HTML; render like body (preserve markup)
              const rawSummary =
                typeof article.summary === "string"
                  ? article.summary
                  : Array.isArray(article.summary)
                    ? JSON.stringify(article.summary)
                    : "";
              const allImageDocs = (article.Related_Documents || []).filter(
                isImageDoc
              );
              const { html: summaryHtml } = rawSummary
                ? replaceImagePlaceholders(rawSummary, allImageDocs)
                : { html: "" };

              const items = parseSummaryItems(
                summaryHtml ? stripEntityTagMarker(summaryHtml) : article.summary
              );
              if (!items.length) return null;
              const visibleItems = summaryOpen ? items : [items[0]!];

              return (
                <div className="article-summary" aria-label="Summary section">
                  <button
                    type="button"
                    className="summary-header"
                    onClick={() => {
                      if (!summaryOpen && isNews) {
                        trackKeyAction({
                          section: "news",
                          action: "view_summary_opened",
                          targetType: "article",
                          targetId: articleId,
                        });
                      }
                      setSummaryOpen((v) => !v);
                    }}
                    aria-expanded={summaryOpen}
                  >
                    <span className="summary-title">Summary</span>
                    <span
                      className={`summary-chevron ${summaryOpen ? "open" : ""}`}
                      aria-hidden="true"
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </button>
                  <ul className="summary-list">
                    {visibleItems.map((itemHtml, idx) => (
                      <li
                        key={`${idx}-${itemHtml}`}
                        dangerouslySetInnerHTML={{ __html: sanitizeHtml(itemHtml) }}
                      />
                    ))}
                  </ul>
                </div>
              );
            })()}

            <ArticleImageLightbox
              articleId={articleId}
              headline={article.Headline || ""}
            />

            {/* Article Body (or embedded PDF viewer when body is empty) */}
            {(() => {
              const embeddablePdfDoc = getEmbeddablePdfDoc(
                article.Related_Documents,
                article.Body
              );
              if (embeddablePdfDoc) {
                const embeddedPdfUrl = getRelatedDocumentUrl(embeddablePdfDoc);
                const pdfFileName =
                  embeddablePdfDoc.name?.trim() ||
                  `${article.Headline || "document"}.pdf`;
                const downloadHref = `/api/article/pdf-proxy?url=${encodeURIComponent(
                  embeddedPdfUrl
                )}&download=${encodeURIComponent(pdfFileName)}`;
                return (
                  <div
                    style={styles.body}
                    className="article-body article-body-embed"
                  >
                    <EmbeddedArticlePdf
                      url={embeddedPdfUrl}
                      title={embeddablePdfDoc.name || "Document"}
                      downloadHref={downloadHref}
                      downloadName={pdfFileName}
                    />
                  </div>
                );
              }

              const allImageDocs = (article.Related_Documents || []).filter(
                isImageDoc
              );
              const { html: withPlaceholders, usedIndices } =
                replaceImagePlaceholders(article.Body, allImageDocs);
              const remainingImages = allImageDocs.filter(
                (_, idx) => !usedIndices.has(idx)
              );
              const { html } = injectImagesIntoBody(
                withPlaceholders,
                remainingImages
              );
              return (
                <div
                  style={styles.body}
                  className="article-body"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(stripEntityTagMarker(html)) }}
                />
              );
            })()}

            {/* Inline image grid (if additional images remain useful outside body) */}
            {(() => {
              const imageAttachmentDocs = getRenderableAttachmentDocs(
                article.Related_Documents,
                "image"
              );
              if (!imageAttachmentDocs.length) return null;
              return (
                <div style={styles.section}>
                  <h2 style={styles.sectionTitle}>Images</h2>
                  <div
                    className="article-ia-images"
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fill, minmax(220px, 1fr))",
                      gap: 16,
                    }}
                  >
                    {imageAttachmentDocs.map((doc, idx) => (
                      <figure key={`${doc.url}-${idx}`} style={{ margin: 0 }}>
                        <img src={doc.url} alt={doc.name || ""} />
                        <figcaption>{doc.name || ""}</figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Related Documents (attachments; skip the PDF shown inline as body) */}
            {(() => {
              const embeddablePdfDoc = getEmbeddablePdfDoc(
                article.Related_Documents,
                article.Body
              );
              const embeddedPdfUrl = embeddablePdfDoc
                ? getRelatedDocumentUrl(embeddablePdfDoc)
                : "";
              const documentAttachments = getRenderableAttachmentDocs(
                article.Related_Documents,
                "document"
              ).filter(
                (d) =>
                  !isAudioDoc(d) && (!embeddedPdfUrl || d.url !== embeddedPdfUrl)
              );
              if (!documentAttachments.length) return null;
              return (
                <div style={styles.section}>
                  <h2 style={styles.sectionTitle}>Related Documents</h2>
                  <div style={styles.tagContainer}>
                    {documentAttachments.map((doc, index) => (
                      <a
                        key={`${doc.url}-${index}`}
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          ...styles.tag,
                          textDecoration: "none",
                        }}
                      >
                        {doc.name || "Document"}
                      </a>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Right: Metadata (1/3) */}
          <div
            className="article-meta"
            style={{ display: "flex", flexDirection: "column", gap: 16 }}
          >
            {/* Publication Date */}
            <div className="card">
              <div className="pub">
                <span className="k">Published</span>
                <span className="v">{formatDate(article.Publication_Date)}</span>
                {latestCorrection?.updated_at ? (
                  <span
                    style={{
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: "var(--t-warn)",
                    }}
                  >
                    Updated {formatCorrectionTimestamp(latestCorrection.updated_at)}
                  </span>
                ) : null}
                {/* Export PDF Button */}
                {ENABLE_PDF_EXPORT &&
                  // PDF-body content (empty Body + uploaded PDF) exports the original file;
                  // with neither text nor a PDF there is nothing to export, so hide the button.
                  (!isArticleBodyEmpty(article.Body) ||
                    Boolean(
                      getEmbeddablePdfDoc(article.Related_Documents, article.Body)
                    )) && (
                  <button
                    onClick={() =>
                      openArticlePdfWindow(article, {
                        preferredCurrencyId: platformCurrencyId,
                      })
                    }
                    className="side-pill-btn b"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
                      <path d="M14 3v5h5" />
                    </svg>
                    Generate PDF
                  </button>
                )}
              </div>
            </div>
            {/* Company of Focus: Company Overview & Financial Overview (single column layout) */}
            {(() => {
              if (!article || !companyOfFocus || companyOfFocusLoading) {
                return null;
              }

              const ct = (
                article.Content_Type ||
                article.content_type ||
                article.Content?.Content_type ||
                article.Content?.Content_Type ||
                ""
              ).trim();
              const isCompanyAnalysisOrExecInterview = /^(company\s*analysis|executive\s*interview|news)$/i.test(
                ct
              );
              if (!isCompanyAnalysisOrExecInterview) return null;

              const overview = companyOfFocus.company_overview;
              const financial = companyOfFocus.financial_overview;

              if (!overview && !financial) return null;

              // City, State, Country. The focus endpoint's hq_location may
              // omit the state, so fall back to the article payload's
              // companies_of_focus[]._locations for the same company.
              const focusIds = [
                companyOfFocus.new_company_id,
                companyOfFocus.company_id,
                companyOfFocus.id,
              ].filter((v): v is number => typeof v === "number" && v > 0);
              const articleLoc = article?.companies_of_focus?.find((c) =>
                focusIds.includes(c.id)
              )?._locations;
              const hq = overview?.hq_location;
              const hqCity = hq?.city || articleLoc?.City || "";
              const hqCountryRaw = hq?.country || articleLoc?.Country || "";
              const hqCountry = /^(us|usa|u\.s\.a?\.?|united states of america)$/i.test(
                hqCountryRaw.trim()
              )
                ? "United States"
                : hqCountryRaw;
              const hqState = hq?.state_province_county || articleLoc?.State__Province__County || "";
              const hqLocation =
                [hqCity, hqState, hqCountry]
                  .map((s) => (s ?? "").trim())
                  .filter(Boolean)
                  .join(", ") || "-";

              const yearFounded = formatCompanyOfFocusYearFounded(
                overview?.year_founded
              );

              const ownership =
                overview?.ownership_type || "-";

              const investorItems = overview?.investors_owners || [];

              const managementEntries =
                overview?.management && overview.management.length
                  ? overview.management.filter((m) => {
                      const titles = m.job_titles || [];
                      const hasTitle = titles.some((t) =>
                        /ceo|founder/i.test((t || "").toString())
                      );
                      const status = (m.status || "").toString().trim();
                      const isCurrent =
                        !status || /^current$/i.test(status);
                      return hasTitle && isCurrent;
                    })
                  : [];

              const employeeCount =
                typeof overview?.employee_count === "number"
                  ? overview.employee_count.toLocaleString("en-US")
                  : "-";

              const pubYear = article?.Publication_Date
                ? new Date(article.Publication_Date).getFullYear()
                : null;
              const fyLabel =
                pubYear && Number.isFinite(pubYear) ? `FY${pubYear}F` : null;

              // Per-metric preferred(platform)/reported(native) value pairs,
              // same extraction used by the Company Profile financials card.
              const revenueField = financial
                ? extractCurrencyField(
                    financial as unknown as Record<string, unknown>,
                    "Revenue_m",
                    FINANCIAL_METRICS_FIELDS.Revenue_m
                  )
                : null;
              const arrField = financial
                ? extractCurrencyField(
                    financial as unknown as Record<string, unknown>,
                    "ARR_m",
                    FINANCIAL_METRICS_FIELDS.ARR_m
                  )
                : null;
              const ebitdaField = financial
                ? extractCurrencyField(
                    financial as unknown as Record<string, unknown>,
                    "EBITDA_m",
                    FINANCIAL_METRICS_FIELDS.EBITDA_m
                  )
                : null;
              const evField = financial
                ? extractCurrencyField(
                    financial as unknown as Record<string, unknown>,
                    "EV",
                    FINANCIAL_METRICS_FIELDS.EV
                  )
                : null;

              // Toggle only appears when some metric actually carries a
              // reported currency that differs from the platform currency.
              const toggleSourceField = [
                revenueField,
                arrField,
                ebitdaField,
                evField,
              ].find(
                (field) =>
                  field?.converted &&
                  field.reportedCurrency &&
                  field.reportedCurrency.trim().toUpperCase() !==
                    (field.preferredCurrency ?? platformCurrency)
                      .trim()
                      .toUpperCase()
              );
              const snapshotFxToggleConfig: FxToggleConfig | null =
                toggleSourceField
                  ? {
                      preferredCode:
                        toggleSourceField.preferredCurrency ?? platformCurrency,
                      nativeCode: toggleSourceField.reportedCurrency as string,
                      preferredSymbol: currencyCodeToToggleSymbol(
                        toggleSourceField.preferredCurrency ?? platformCurrency
                      ),
                      nativeSymbol: currencyCodeToToggleSymbol(
                        toggleSourceField.reportedCurrency as string
                      ),
                    }
                  : null;

              const revenueDisplay = formatSnapshotMoney(
                revenueField,
                snapshotCurrencyMode
              );

              const arrDisplay = formatSnapshotMoney(
                arrField,
                snapshotCurrencyMode
              );

              const ebitdaDisplay = formatSnapshotMoney(
                ebitdaField,
                snapshotCurrencyMode
              );

              const evDisplay = formatSnapshotMoney(evField, snapshotCurrencyMode);

              const revenueMultipleDisplay = financial
                ? formatMultiple(financial.Revenue_multiple)
                : "-";

              const evNum =
                snapshotCurrencyMode === "native"
                  ? evField?.reportedValue ?? NaN
                  : evField?.preferredValue ?? NaN;
              const ebitdaNum =
                snapshotCurrencyMode === "native"
                  ? ebitdaField?.reportedValue ?? NaN
                  : ebitdaField?.preferredValue ?? NaN;
              const evEbitdaMultipleDisplay =
                Number.isFinite(evNum) && Number.isFinite(ebitdaNum) && ebitdaNum !== 0
                  ? formatMultiple(evNum / ebitdaNum)
                  : "-";

              const revenueGrowthDisplay = financial
                ? formatPercent(financial.Rev_Growth_PC)
                : "-";

              const ruleOf40Display = financial
                ? formatPercent(financial.Rule_of_40)
                : "-";

              const isEmptyVal = (v: string) => !v || v === "-";

              return (
                <>
                  {overview && (
                    <div className="card">
                      <header>
                        <h2>Company overview</h2>
                      </header>
                      <div className="rows">
                        {companyOfFocus?.id && companyOfFocus?.name && (
                          <div className="r">
                            <span className="k">Company</span>
                            <span
                              className="v"
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                justifyContent: "flex-end",
                                gap: "6px",
                              }}
                              onClick={() => {
                                if (isNews) {
                                  trackKeyAction({
                                    section: "news",
                                    action: "company_of_focus_clicked",
                                    targetType: "company",
                                    targetId: companyOfFocus.id,
                                  });
                                }
                              }}
                            >
                              <EntityChip
                                kind="company"
                                href={`/company/${companyOfFocus.id}`}
                                style={{ marginBottom: 4 }}
                                label={companyOfFocus.name}
                              >
                                {hqCountryIso2 ? (
                                  <CountryFlagImg
                                    iso2={hqCountryIso2}
                                    size={ARTICLE_FLAG_SIZE_PX}
                                  />
                                ) : null}
                              </EntityChip>
                            </span>
                          </div>
                        )}
                        <div className="r">
                          <span className="k">HQ location</span>
                          <span className={`v${isEmptyVal(hqLocation) ? " none" : ""}`}>
                            {isEmptyVal(hqLocation) ? "Not available" : hqLocation}
                          </span>
                        </div>
                        <div className="r">
                          <span className="k">Year founded</span>
                          <span className={`v${isEmptyVal(yearFounded) ? " none" : ""}`}>
                            {isEmptyVal(yearFounded) ? "Not available" : yearFounded}
                          </span>
                        </div>
                        <div className="r">
                          <span className="k">Ownership type</span>
                          <span className={`v${isEmptyVal(ownership) ? " none" : ""}`}>
                            {isEmptyVal(ownership) ? "Not available" : ownership}
                          </span>
                        </div>
                        <div className="r">
                          <span className="k">Investor(s) / owner(s)</span>
                          <span
                            className={`v${investorItems.length ? "" : " none"}`}
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              justifyContent: "flex-end",
                              gap: "6px",
                            }}
                          >
                            {investorItems && investorItems.length ? (
                              investorItems
                                .filter((inv) => inv && inv.name)
                                .map((inv, idx) => {
                                  const name = inv.name || "";
                                  const id =
                                    typeof inv.id === "number" ? inv.id : null;
                                  const internalHref =
                                    id && id > 0 ? `/investors/${id}` : "";
                                  const href = internalHref || inv.url || "";
                                  return (
                                    <EntityChip
                                      key={`${name}-${idx}`}
                                      kind="investor"
                                      href={href || null}
                                      external={!internalHref && !!href}
                                      style={{ marginBottom: 4 }}
                                      label={name}
                                    />
                                  );
                                })
                            ) : (
                              <span>Not available</span>
                            )}
                          </span>
                        </div>
                        <div className="r">
                          <span className="k">Management</span>
                          <span
                            className={`v${managementEntries.length ? "" : " none"}`}
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              justifyContent: "flex-end",
                              gap: "6px",
                            }}
                          >
                            {managementEntries && managementEntries.length ? (
                              managementEntries.map((m, idx) => {
                                const name = m.name || "";
                                const label = name;
                                const individualId =
                                  (m as { individual_id?: number })
                                    .individual_id ??
                                  (typeof m.id === "number" ? m.id : undefined);
                                const internalHref = individualId
                                  ? `/individual/${individualId}`
                                  : "";
                                const href = internalHref || m.linkedin_url || "";
                                return (
                                  <EntityChip
                                    key={`${name}-${idx}`}
                                    kind="individual"
                                    href={href || null}
                                    external={!internalHref && !!href}
                                    style={{ marginBottom: 4 }}
                                    label={label}
                                  />
                                );
                              })
                            ) : (
                              <span>Not available</span>
                            )}
                          </span>
                        </div>
                        <div className="r">
                          <span className="k">Number of employees</span>
                          <span className={`v${isEmptyVal(employeeCount) ? " none" : ""}`}>
                            {isEmptyVal(employeeCount) ? "Not available" : employeeCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {financial && (
                    <div className="card" id="fincard" style={{ overflow: "visible" }}>
                      <div className="tabhead">
                        <div className="ctabs" role="tablist">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={financialTab === "overview"}
                            className={`ctab ${
                              financialTab === "overview" ? "on" : ""
                            }`}
                            onClick={() => setFinancialTab("overview")}
                          >
                            Financial Overview
                          </button>
                          {SHOW_ARTICLE_TRANSACTION_COMPS && (
                          <button
                            type="button"
                            role="tab"
                            aria-selected={financialTab === "comps"}
                            className={`ctab ${
                              financialTab === "comps" ? "on" : ""
                            }`}
                            onClick={() => setFinancialTab("comps")}
                          >
                            Transaction comps
                          </button>
                          )}
                        </div>
                        <div
                          style={{
                            marginLeft: "auto",
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          {fyLabel && (
                            <span className="lp-chip lp-chip-neutral">{fyLabel}</span>
                          )}
                          {snapshotFxToggleConfig && (
                            <FinancialsCurrencyToggle
                              config={snapshotFxToggleConfig}
                              mode={snapshotCurrencyMode}
                              onChange={setSnapshotCurrencyMode}
                              compact
                            />
                          )}
                        </div>
                      </div>

                      {financialTab === "overview" ? (
                        <div className="rows src">
                          <div className="r hd">
                            <span>Metric</span>
                            <span>Value</span>
                            <span>Source</span>
                          </div>
                          <div className="r">
                            <span className="k">Revenue (m)</span>
                            <span className="v">{revenueDisplay}</span>
                            <span className="s">
                              {getFinancialSourceLabel(financial.Revenue_source_label)}
                            </span>
                          </div>
                          <div className="r">
                            <span className="k">ARR (m)</span>
                            <span className="v">{arrDisplay}</span>
                            <span className="s">
                              {getFinancialSourceLabel(financial.ARR_source_label)}
                            </span>
                          </div>
                          <div className="r">
                            <span className="k">EBITDA (m)</span>
                            <span className="v">{ebitdaDisplay}</span>
                            <span className="s">
                              {getFinancialSourceLabel(financial.EBITDA_source_label)}
                            </span>
                          </div>
                          <div className="r">
                            <span className="k">Enterprise value (m)</span>
                            <span className="v">{evDisplay}</span>
                            <span className="s">
                              {getFinancialSourceLabel(financial.EV_source_label)}
                            </span>
                          </div>
                          <div className="r">
                            <span className="k">Revenue growth</span>
                            <span className="v">{revenueGrowthDisplay}</span>
                            <span className="s">
                              {getFinancialSourceLabel(
                                financial.Rev_growth_source_label
                              )}
                            </span>
                          </div>
                          <div className="r">
                            <span className="k">Rule of 40</span>
                            <span className="v">{ruleOf40Display}</span>
                            <span className="s">
                              {getFinancialSourceLabel(
                                financial.Rule_of_40_source_label
                              )}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="rows src">
                          <div className="r hd">
                            <span>Multiple</span>
                            <span>{fyLabel || "Value"}</span>
                            <span>Source</span>
                          </div>
                          <div className="r">
                            <span className="k">EV / Revenue</span>
                            <span className="v">{revenueMultipleDisplay}</span>
                            <span className="s">
                              {getFinancialSourceLabel(
                                financial.Revenue_multiple_source_label
                              )}
                            </span>
                          </div>
                          <div className="r">
                            <span className="k">EV / EBITDA</span>
                            <span className="v">{evEbitdaMultipleDisplay}</span>
                            <span className="s">
                              {getFinancialSourceLabel(
                                financial.EV_source_label ||
                                  financial.EBITDA_source_label
                              )}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              );
            })()}
            {/* Competitors (Company Analysis only) */}
            {(isCompanyAnalysis && (competitorsLoading || hasCompetitorsData)) && (
              <div className="card">
                <header>
                  <h2>{peersTitle}</h2>
                </header>
                {competitorsLoading ? (
                  <div style={{ color: "var(--t-muted)", fontSize: 14, padding: "14px 16px" }}>
                    Loading...
                  </div>
                ) : (
                  <>
                    {competitors?.peers_and_competitors?.length ? (
                      <div className="chipset">
                        {competitors.peers_and_competitors.map((c) => (
                          <EntityChip
                            key={`peer-${c.id}`}
                            kind="company"
                            href={`/company/${c.id}`}
                            label={c.name}
                          />
                        ))}
                      </div>
                    ) : null}

                    {competitors?.potential_acquirers?.length ? (
                      <div>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: "var(--t-muted)",
                            padding: "10px 16px 0",
                          }}
                        >
                          Potential Acquirers
                        </div>
                        <div className="chipset">
                          {competitors.potential_acquirers.map((c) => (
                            <EntityChip
                              key={`acq-${c.id}`}
                              kind="company"
                              href={`/company/${c.id}`}
                              label={c.name}
                            />
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {competitors?.acquisition_targets?.length ? (
                      <div>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: "var(--t-muted)",
                            padding: "10px 16px 0",
                          }}
                        >
                          Acquisition Targets
                        </div>
                        <div className="chipset">
                          {competitors.acquisition_targets.map((c) => (
                            <EntityChip
                              key={`tgt-${c.id}`}
                              kind="company"
                              href={`/company/${c.id}`}
                              label={c.name}
                            />
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            )}
            {/* Companies + Generate Table (sidebar) */}
            {canOpenCompanyTable && (
              <div className="card">
                <header>
                  <h2>
                    {article.companies_mentioned &&
                    article.companies_mentioned.length > 0
                      ? "Companies"
                      : "Company"}
                  </h2>
                  <button
                    type="button"
                    className="side-pill-btn r"
                    onClick={handleOpenGenerateTable}
                  >
                    Generate table
                  </button>
                </header>
                {!showMarketLandscape &&
                  article.companies_mentioned &&
                  article.companies_mentioned.length > 0 && (
                    <div className="chipset">
                      {article.companies_mentioned.map((company) => {
                        const href = getMentionedEntityHref(company);
                        return (
                          <EntityChip
                            key={company.id}
                            kind={mentionedEntityKind(href)}
                            href={href}
                            label={company.name}
                          />
                        );
                      })}
                    </div>
                  )}
              </div>
            )}

            <ArticleThreadLinks links={article.thread_links ?? []} />

            {/* Sectors Section */}
            {article.sectors && article.sectors.length > 0 && (() => {
              // Primary and secondary sectors as two labelled groups, empty groups left out
              const linked = article.sectors.filter((sector) => getSectorId(sector));
              const groups = [
                {
                  label: "Primary sectors",
                  kind: "sector" as const,
                  items: linked.filter((sector) => sector.Sector_importance === "Primary"),
                },
                {
                  label: "Secondary sectors",
                  kind: "subsector" as const,
                  items: linked.filter((sector) => sector.Sector_importance !== "Primary"),
                },
              ].filter((group) => group.items.length > 0);
              if (groups.length === 0) return null;
              return (
                <div className="card">
                  <header>
                    <h2>Sectors</h2>
                  </header>
                  {groups.map((group) => (
                    <div key={group.label}>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: "var(--t-muted)",
                          padding: "10px 16px 0",
                        }}
                      >
                        {group.label}
                      </div>
                      <div className="chipset">
                        {group.items.map((sector) => {
                          const sid = getSectorId(sector);
                          return (
                            <EntityChip
                              key={sid}
                              kind={group.kind}
                              href={group.kind === "sector" ? `/sector/${sid}` : `/sub-sector/${sid}`}
                              title="Open sector page"
                              label={sector.sector_name}
                            />
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
            {(() => {
              const ct = (
                article.Content_Type ||
                article.content_type ||
                article.Content?.Content_type ||
                article.Content?.Content_Type ||
                ""
              ).trim();
              const isHotTake = /^(hot\s*take)$/i.test(ct);
              const events = article.Related_Corporate_Event || [];
              if (!isHotTake || !Array.isArray(events) || events.length === 0) {
                return null;
              }
              return (
                <div className="card">
                  <header>
                    <h2>Related Corporate Event</h2>
                  </header>
                  <div className="chipset">
                    {events.map((ev, idx) => {
                      const id = ev?.id;
                      const label = (ev?.description || "View event").trim();
                      return typeof id === "number" && id > 0 ? (
                        <Link
                          key={id}
                          href={`/corporate-event/${id}`}
                          className="lp-chip"
                          prefetch={false}
                        >
                          {label}
                        </Link>
                      ) : (
                        <span key={`ev-${idx}`} className="lp-chip">
                          {label}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>
      <Footer />
      {showGenerateTableModal && (
        <CustomCompanyTableModal
          onClose={() => setShowGenerateTableModal(false)}
          tableLoading={tableLoading}
          tableRows={tableRows}
          selectedCompanyIds={selectedCompanyIds}
          onSelectedCompanyIdsChange={setSelectedCompanyIds}
          selectedColumnKeys={selectedColumnKeys}
          onSelectedColumnKeysChange={setSelectedColumnKeys}
          getCellValue={getTableCellValue}
          onExportCsv={handleExportTableCsv}
        />
      )}
      <style
        dangerouslySetInnerHTML={{
          __html: `
          .article-layout { display: grid; grid-template-columns: minmax(0, 1250px) 420px; align-items: start; gap: 16px; }
          .article-meta { position: sticky; top: 24px; }
          @media (max-width: 1024px) { .article-layout { grid-template-columns: 1fr; } }
          /* Summary accordion */
          .article-summary {
            border: 1px solid var(--c-line-e2e8fd);
            background: var(--t-azure-soft);
            border-radius: 12px;
            padding: 15px 18px;
            margin-bottom: 24px;
          }
          .summary-header {
            width: 100%;
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
            background: transparent;
            border: none;
            padding: 0;
            cursor: pointer;
            text-align: left;
          }
          .summary-title {
            font-size: 11px;
            font-weight: 800;
            color: var(--ax-cyan-700);
            letter-spacing: 1.1px;
            text-transform: uppercase;
          }
          .summary-chevron {
            display: inline-flex;
            flex-shrink: 0;
            color: var(--ax-cyan-700);
            transition: transform 0.2s ease;
          }
          .summary-chevron.open {
            transform: rotate(180deg);
          }
          .summary-list {
            margin: 10px 0 0 0;
            padding-left: 22px;
            color: var(--ax-gray-700);
            list-style: disc !important;
            list-style-position: outside;
          }
          .summary-list li {
            display: list-item !important;
            margin: 6px 0;
            line-height: 1.5;
          }
          /* Content builder: highlight & key point (TipTap asymmetrix-* marks) */
          .article-body .asymmetrix-highlight,
          .summary-list .asymmetrix-highlight,
          .article-body mark,
          .summary-list mark {
            background: var(--c-bg-fff3bf);
            border-radius: 3px;
            padding: 0 2px;
            display: inline;
            box-decoration-break: clone;
            -webkit-box-decoration-break: clone;
          }
          .article-body .asymmetrix-key-point,
          .summary-list .asymmetrix-key-point {
            background: var(--c-bg-fff3bf);
            border-radius: 3px;
            padding: 0 2px 0 4px;
            display: inline;
            border-left: 3px solid #f59e0b;
            font-weight: 600;
            box-decoration-break: clone;
            -webkit-box-decoration-break: clone;
          }
          .article-body .asymmetrix-highlight-section {
            background: var(--c-bg-fff3bf);
            border-radius: 3px;
            padding: 12px 14px;
            margin: 1rem 0;
          }
          /* Preserve HTML formatting inside article body */
          .article-body p { margin: 0 0 1rem 0; }
          .article-body ul { list-style: disc; margin: 0 0 1rem 1.25rem; padding-left: 1.25rem; }
          .article-body ol { list-style: decimal; margin: 0 0 1rem 1.25rem; padding-left: 1.25rem; }
          .article-body li { margin-bottom: 0.5rem; }
          .article-body h1, .article-body h2, .article-body h3, .article-body h4, .article-body h5, .article-body h6 { margin: 1.25rem 0 0.75rem; font-weight: 700; }
          .article-body h2 { font-size: 19px; font-weight: 800; color: var(--t-ink); letter-spacing: -0.02em; margin: 26px 0 16px; padding-bottom: 9px; border-bottom: 2px solid var(--t-ink); }
          .article-body h3 { font-size: 15px; font-weight: 700; color: var(--t-ink); margin: 22px 0 10px; }
          .article-body h4 { font-size: 11px; font-weight: 800; color: var(--t-muted); letter-spacing: 0.06em; text-transform: uppercase; margin: 18px 0 8px; }
          .article-body dl { margin: 0 0 1rem; }
          .article-body dt { float: left; clear: left; width: 214px; font-weight: 700; color: var(--t-ink); padding: 8px 12px 8px 0; }
          .article-body dd { margin-left: 214px; padding: 8px 0; border-top: 1px solid var(--t-hair); color: var(--ax-gray-700); }
          .article-body dd:first-of-type { border-top: none; }
          .article-body a { color: var(--t-azure); text-decoration: underline; }
          .article-body blockquote { margin: 1rem 0; padding-left: 1rem; border-left: 3px solid var(--t-divider); color: var(--ax-gray-700); }
          .article-body table { width: 100%; border-collapse: collapse; margin: 1rem 0; }
          .article-body th, .article-body td { border: 1px solid var(--t-divider); padding: 8px; text-align: left; }
          /* Images inside article body */
          .article-body img { max-width: 100%; height: auto; display: block; margin: 1rem auto; border-radius: 8px; }
          .article-body figure { margin: 1rem 0; }
          .article-body figcaption { text-align: center; font-size: 0.875rem; color: var(--t-muted); margin-top: 0.5rem; }
          .article-inline-image { margin: 1.25rem 0; }
          /* Embedded PDF viewer (vertical slider) shown in place of an empty body */
          .article-body a.article-pdf-embed-download,
          .article-pdf-embed-download {
            position: absolute;
            top: 12px;
            right: 12px;
            z-index: 2;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            line-height: 1;
            padding: 9px 16px;
            border-radius: 8px;
            border: 1px solid var(--c-line-2a46ea);
            background: var(--c-bg-2a46ea);
            color: #fff !important;
            font-family: inherit;
            font-size: 13px;
            font-weight: 600;
            text-decoration: none !important;
            white-space: nowrap;
            cursor: pointer;
            box-shadow: 0 2px 8px rgba(10, 14, 26, 0.18);
            transition: background 0.15s ease, border-color 0.15s ease,
              box-shadow 0.15s ease;
          }
          .article-pdf-embed-download svg {
            flex-shrink: 0;
            display: block;
          }
          .article-body a.article-pdf-embed-download:hover,
          .article-pdf-embed-download:hover {
            background: var(--c-bg-1f35c2);
            border-color: var(--c-line-1f35c2);
            box-shadow: 0 4px 12px rgba(10, 14, 26, 0.24);
          }
          .article-body a.article-pdf-embed-download:visited,
          .article-pdf-embed-download:visited {
            color: #fff !important;
          }
          .article-pdf-embed {
            user-select: none;
            -webkit-user-select: none;
          }
          .article-pdf-embed-status {
            margin: 0 0 16px;
            color: var(--t-muted);
            font-size: 14px;
          }
          .article-pdf-embed-error {
            margin: 0 0 16px;
            color: var(--c-fg-b42318);
            font-size: 14px;
          }
          .article-pdf-embed-viewport {
            position: relative;
            border: 1px solid var(--t-divider);
            border-radius: 8px;
            background: var(--c-bg-f7f8fc);
            overflow: hidden;
          }
          .article-pdf-embed-pages {
            height: min(80vh, 1100px);
            overflow-y: auto;
            overflow-x: hidden;
            scroll-snap-type: y mandatory;
            scroll-behavior: smooth;
          }
          .article-pdf-embed-slide {
            height: 100%;
            width: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 16px;
            box-sizing: border-box;
            scroll-snap-align: start;
            scroll-snap-stop: always;
          }
          .article-pdf-embed-pages { overscroll-behavior: contain; }
          .article-pdf-embed-pages.article-pdf-zoomed { overflow-x: auto; scroll-snap-type: none; }
          .article-pdf-embed-pages.article-pdf-zoomed .article-pdf-embed-slide {
            height: auto; min-height: 100%; width: max-content; min-width: 100%;
            scroll-snap-align: none; scroll-snap-stop: normal;
          }
          .article-pdf-embed-pages.article-pdf-zoomed .article-pdf-embed-canvas {
            max-width: none; max-height: none; height: auto; flex: none;
          }
          .article-pdf-zoombar {
            position: absolute; top: 12px; left: 12px; z-index: 2;
            display: flex; align-items: center; gap: 4px; padding: 4px;
            border: 1px solid var(--t-divider); border-radius: 8px;
            background: color-mix(in srgb, var(--t-panel) 92%, transparent);
            box-shadow: 0 1px 4px rgba(10, 14, 26, 0.12);
          }
          .article-pdf-zoombar button {
            min-width: 28px; height: 28px; padding: 0 8px; border-radius: 6px;
            border: 1px solid var(--t-divider); background: var(--t-panel);
            color: var(--t-ink); font-size: 14px; cursor: pointer;
          }
          .article-pdf-zoombar button:disabled { opacity: 0.4; cursor: default; }
          .article-pdf-zoombar .article-pdf-zoomfit { font-size: 12px; font-weight: 600; }
          .article-pdf-zoomlevel { min-width: 44px; text-align: center; font-size: 12px; color: var(--t-ink); }
          .article-pdf-embed-canvas {
            max-width: 100%;
            max-height: 100%;
            width: auto;
            height: auto;
            display: block;
            box-shadow: 0 1px 6px rgba(10, 14, 26, 0.1);
            border-radius: 2px;
            background: var(--t-panel);
          }
          .article-pdf-embed-nav {
            position: absolute;
            right: 12px;
            width: 36px;
            height: 36px;
            border-radius: 50%;
            border: 1px solid var(--t-divider);
            background: color-mix(in srgb, var(--t-panel) 92%, transparent);
            color: var(--t-ink);
            font-size: 13px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 1px 4px rgba(10, 14, 26, 0.12);
          }
          .article-pdf-embed-nav:hover:not(:disabled) {
            background: var(--t-panel);
          }
          .article-pdf-embed-nav:disabled {
            opacity: 0.35;
            cursor: default;
          }
          .article-pdf-embed-nav-up {
            top: 12px;
          }
          .article-pdf-embed-nav-down {
            bottom: 12px;
          }
          .article-pdf-embed-counter {
            position: absolute;
            left: 50%;
            bottom: 12px;
            transform: translateX(-50%);
            padding: 4px 12px;
            border-radius: 999px;
            background: rgba(10, 14, 26, 0.72);
            color: #fff;
            font-size: 12px;
            font-weight: 600;
            letter-spacing: 0.02em;
          }
          /* ---- Sidebar rail: card shell + rows/tabs/chips (verbatim from
             New Design/ReportDetail.html's right-rail handoff) ---- */
          .article-meta .card {
            background: var(--t-panel);
            border: 1px solid var(--t-divider);
            border-radius: 16px;
            box-shadow: 0 1px 3px rgba(16, 28, 70, 0.06), 0 1px 2px rgba(16, 28, 70, 0.04);
            overflow: hidden;
          }
          .article-meta .card > header {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 13px 16px;
            border-bottom: 1px solid var(--t-hair);
          }
          .article-meta .card > header h2 {
            margin: 0;
            font-size: 14.5px;
            font-weight: 700;
            letter-spacing: -0.014em;
            color: var(--t-ink);
          }
          .article-meta .card > header .r {
            margin-left: auto;
          }
          /* Published strip (headerless first card) */
          .article-meta .pub {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 13px 16px;
            flex-wrap: wrap;
          }
          .article-meta .pub .k {
            font-size: 10.5px;
            font-weight: 800;
            letter-spacing: 0.09em;
            text-transform: uppercase;
            color: var(--t-muted);
          }
          .article-meta .pub .v {
            font-size: 13.5px;
            font-weight: 700;
            color: var(--t-ink);
            font-variant-numeric: tabular-nums;
          }
          .article-meta .pub .b {
            margin-left: auto;
          }
          /* Key / value rows (Company overview) */
          .article-meta .rows {
            display: flex;
            flex-direction: column;
          }
          .article-meta .rows .r {
            display: flex;
            align-items: center;
            gap: 14px;
            padding: 9px 16px;
            border-top: 1px solid var(--t-hair);
            font-size: 12.5px;
          }
          .article-meta .rows .r:first-child {
            border-top: none;
          }
          .article-meta .rows .k {
            color: var(--t-muted);
            font-weight: 500;
            flex-shrink: 0;
          }
          .article-meta .rows .v {
            margin-left: auto;
            text-align: right;
            font-weight: 700;
            color: var(--t-ink2);
            font-variant-numeric: tabular-nums;
          }
          .article-meta .rows .v.none {
            color: var(--t-muted);
            font-weight: 500;
          }
          .article-meta .rows .r:hover {
            background: var(--t-azure-soft);
          }
          /* Financial snapshot: 3-column rows with a Source column */
          .article-meta .rows.src .r {
            display: grid;
            grid-template-columns: 1fr auto 84px;
            gap: 0 14px;
            align-items: baseline;
            border-top: 1px solid var(--t-hair);
          }
          .article-meta .rows.src .v {
            margin-left: 0;
            text-align: left;
          }
          .article-meta .rows.src .s {
            text-align: right;
            font-size: 11px;
            font-weight: 500;
            color: var(--t-muted);
            white-space: nowrap;
          }
          .article-meta .rows.src .hd {
            padding: 8px 16px;
            background: var(--t-paper);
            border-bottom: 1px solid var(--t-divider);
            border-top: none;
          }
          .article-meta .rows.src .hd span {
            font-size: 10px;
            font-weight: 800;
            letter-spacing: 0.09em;
            text-transform: uppercase;
            color: var(--t-muted);
          }
          .article-meta .rows.src .hd:hover {
            background: var(--t-paper);
          }
          /* In-card tab strip (Financial Overview / Transaction comps) */
          .article-meta .tabhead {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 11px 16px;
            border-bottom: 1px solid var(--t-hair);
            flex-wrap: wrap;
          }
          .article-meta .ctabs {
            display: flex;
            align-items: center;
            gap: 18px;
          }
          .article-meta .ctab {
            background: none;
            border: none;
            padding: 0 0 3px;
            font-family: inherit;
            font-size: 14.5px;
            font-weight: 600;
            color: var(--t-muted);
            cursor: pointer;
            border-bottom: 2px solid transparent;
          }
          .article-meta .ctab:hover {
            color: var(--ax-gray-700);
          }
          .article-meta .ctab.on {
            color: var(--t-ink);
            font-weight: 700;
            border-bottom-color: var(--c-line-2a46ea);
          }
          /* Chip sets (Companies, Sectors, Related Corporate Event) */
          .article-meta .chipset {
            display: flex;
            flex-wrap: wrap;
            gap: 7px;
            padding: 14px 16px;
          }
          .article-meta .lp-chip {
            display: inline-flex;
            align-items: center;
            height: 24px;
            padding: 0 10px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 600;
            white-space: nowrap;
            background: var(--t-azure-soft);
            color: var(--ax-cyan-700);
            text-decoration: none;
          }
          .article-meta .lp-chip-neutral {
            background: var(--t-paper);
            border: 1px solid var(--t-divider);
            color: var(--ax-gray-700);
          }
          .article-meta .side-pill-btn {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            background: var(--t-panel);
            color: var(--t-azure);
            font-weight: 700;
            font-size: 13px;
            padding: 7px 14px;
            border-radius: 999px;
            border: 1px solid var(--t-card-hover-border);
            box-shadow: 0 1px 2px rgba(16, 28, 70, 0.05);
            cursor: pointer;
            white-space: nowrap;
          }
          #fincard {
            overflow: visible !important;
          }
        `,
        }}
      />
    </div>
    </AppShell>
  );
};

export default ArticleDetailPage;
