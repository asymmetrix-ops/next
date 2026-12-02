// Shapes the list-summary UI expects. The endpoints that will fill these are
// not available yet — see `useListSummary` for the single place to connect them.

export type ListSubTab =
  | "summary"
  | "entities"
  | "news"
  | "insights"
  | "dealRadar"
  | "events"
  | "comps";

/** `label` may be empty when the filter is described by a single phrase. */
export type ListFilterChip = { label: string; value: string };

export type ListChange = {
  kind: "added" | "removed";
  entityName: string;
  entityHref?: string;
  entityIso2?: string | null;
  /** e.g. "Company · London" */
  entityMeta?: string;
  /** Plain-text description. Use `from`/`to` for a changed field. */
  field?: string;
  from?: string;
  to?: string;
  note?: string;
  dateLabel: string;
};

export type ListNewsItem = {
  id: string;
  /** Sale process | Appointment | Fundraise | Sector … */
  category: string;
  tone: "sale" | "appointment" | "fundraise" | "sector";
  dateLabel: string;
  /** "Focus on" | "Mentions" | "Sector" */
  relation: string;
  entityName: string;
  entityHref?: string;
  entityIso2?: string | null;
  title: string;
  href?: string;
  isNew?: boolean;
};

export type ListInsightItem = {
  id: string;
  type: "Deal Perspective" | "Company Analysis" | "Sector Analysis" | string;
  tone: "deal" | "company" | "sector";
  dateLabel: string;
  title: string;
  summary: string;
  href?: string;
};

export type ListEventItem = {
  id: string;
  title: string;
  href?: string;
  dateLabel: string;
  type: "Acquisition" | "Investment" | "Partnership stake" | string;
  tone: "acq" | "inv" | "pt";
  parties: { role: string; name: string; href?: string; iso2?: string | null }[];
  dealValue: string;
};

export type ListDealRadarItem = {
  id: string;
  company: string;
  href?: string;
  sectors: string[];
  iso2?: string | null;
  stage: string;
  stageTone: "reported" | "anticipated";
};

export type ListCompItem = {
  id: string;
  target: string;
  href?: string;
  /** "November 18, 2026 · to Red Flag Alert" */
  subtitle: string;
  evGbpM: number | null;
  evRevenue: string | null;
  evRevenueBasis?: string;
  evEbitda: string | null;
  evEbitdaBasis?: string;
  logoColor: string;
  logoText: string;
  iso2?: string | null;
  /** Raw `logo` from the API (resolved with resolveCompanyLogoSrc). */
  logo?: string | null;
};

export type ListCompositionSegment = { label: string; count: number; color: string };

export type ListActiveParty = {
  name: string;
  href?: string;
  iso2?: string | null;
  detail: string;
  countLabel: string;
};

export type ListAlertSettings = {
  /** Master switch for the list (lists/{id}/notify); true when unset. */
  notify: boolean;
  newEntity: boolean;
  news: boolean;
  insights: boolean;
  events: boolean;
  /** Shown in the bell. */
  inApp: boolean;
  /** Included in the platform email digest (only if the user has turned the email on in settings). */
  dailyDigest: boolean;
};

export type ListSummaryData = {
  linkedToFilters: boolean;
  filters: ListFilterChip[];
  manualCount: number;
  updatedLabel: string;
  changes: {
    windowLabel: string;
    added: number;
    removed: number;
    events: number;
    news: number;
    items: ListChange[];
  };
  news: { total: number; newCount: number; items: ListNewsItem[]; loading: boolean };
  insights: { total: number; items: ListInsightItem[]; loading: boolean };
  events: { total: number; windowLabel: string; items: ListEventItem[]; loading: boolean };
  dealRadar: { total: number; items: ListDealRadarItem[]; loading: boolean };
  comps: { total: number; items: ListCompItem[]; currencySymbol: string; loading: boolean };
  composition: {
    entityType: ListCompositionSegment[];
    ownership: ListCompositionSegment[];
    secondarySectors: ListCompositionSegment[];
  };
  mostActive: { investors: ListActiveParty[]; advisors: ListActiveParty[]; loading: boolean };
  alerts: ListAlertSettings;
};
