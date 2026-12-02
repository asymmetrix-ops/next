import type { ListSummaryData } from "./types";

// Placeholder content taken from the design hand-off. Used until the
// list-summary endpoints exist; the UI labels it as sample data.
export const SAMPLE_LIST_SUMMARY: ListSummaryData = {
  linkedToFilters: true,
  filters: [
    { label: "Primary sector", value: "Company Data" },
    { label: "HQ", value: "United Kingdom" },
  ],
  manualCount: 3,
  updatedLabel: "Updated today, 06:00",
  changes: {
    windowLabel: "Last 30 days",
    added: 3,
    removed: 1,
    events: 5,
    news: 11,
    items: [
      { kind: "added", entityName: "Endole", entityMeta: "Company · London", field: "Primary sector changed", from: "Business Services", to: "Company Data", dateLabel: "Nov 30" },
      { kind: "added", entityName: "Red Flag Alert", entityMeta: "Company · Manchester", note: "New on Asymmetrix. Matches Primary sector: Company Data and HQ: United Kingdom", dateLabel: "Nov 28" },
      { kind: "added", entityName: "Data Axle UK", entityMeta: "Company · London", field: "HQ changed", from: "United States", to: "United Kingdom", dateLabel: "Nov 27" },
      { kind: "removed", entityName: "Cognism", entityMeta: "Company · London", field: "Primary sector changed", from: "Company Data", to: "Sales Intelligence", note: "No longer matches the list filters.", dateLabel: "Nov 25" },
    ],
  },
  news: {
    total: 24,
    newCount: 5,
    items: [
      { id: "n1", category: "Sale process", tone: "sale", dateLabel: "Yesterday", relation: "Focus on", entityName: "Creditsafe", title: "Creditsafe owners weigh options for credit data business", isNew: true },
      { id: "n2", category: "Appointment", tone: "appointment", dateLabel: "Today", relation: "Mentions", entityName: "Beauhurst", title: "Beauhurst appoints former Experian executive as Chief Revenue Officer", isNew: true },
      { id: "n3", category: "Fundraise", tone: "fundraise", dateLabel: "Nov 28", relation: "Focus on", entityName: "Red Flag Alert", title: "Red Flag Alert secures growth facility to fund further acquisitions" },
      { id: "n4", category: "Sector", tone: "sector", dateLabel: "Nov 26", relation: "Sector", entityName: "Company Data", title: "Companies House identity checks push demand for verified UK company data" },
    ],
  },
  insights: {
    total: 6,
    items: [
      { id: "i1", type: "Deal Perspective", tone: "deal", dateLabel: "Nov 20, 2026", title: "Creditsafe: why Bain is testing the market now", summary: "Bain's 2021 entry multiple and five years of SME credit data growth frame what a buyer is likely to pay." },
      { id: "i2", type: "Company Analysis", tone: "company", dateLabel: "Oct 8, 2026", title: "Company Analysis - Beauhurst", summary: "Beauhurst's private company dataset has become a default for UK ecosystem research; the Series B funds a move into Europe." },
    ],
  },
  events: {
    total: 9,
    windowLabel: "Last 12 months",
    items: [
      { id: "e1", title: "Red Flag Alert acquires Company Watch", dateLabel: "Nov 18, 2026", type: "Acquisition", tone: "acq", parties: [{ role: "Acquirer", name: "Red Flag Alert" }, { role: "Advisor", name: "Cavendish" }], dealValue: "Undisclosed" },
      { id: "e2", title: "Beauhurst raises £18M Series B led by Mobeus", dateLabel: "Oct 2, 2026", type: "Investment", tone: "inv", parties: [{ role: "Investor", name: "Mobeus Equity Partners" }], dealValue: "£18.0M" },
      { id: "e3", title: "Livingbridge acquires stake in Black Swan Data", dateLabel: "Aug 21, 2026", type: "Partnership stake", tone: "pt", parties: [{ role: "Investor", name: "Livingbridge" }, { role: "Advisor", name: "Arma Partners" }], dealValue: "£45.0M" },
    ],
  },
  dealRadar: {
    total: 3,
    items: [
      { id: "d1", company: "Creditsafe", sectors: ["Company Data", "Credit", "KYC / KYB"], stage: "Reported in Market", stageTone: "reported" },
      { id: "d2", company: "Black Swan Data", sectors: ["Company Data", "Marketing"], stage: "Anticipated within 18 months", stageTone: "anticipated" },
      { id: "d3", company: "Endole", sectors: ["Company Data", "Credit"], stage: "Anticipated within 18 months", stageTone: "anticipated" },
      { id: "d4", company: "Red Flag Alert", sectors: ["Company Data", "Credit", "GRC"], stage: "Anticipated within 18 months", stageTone: "anticipated" },
      { id: "d5", company: "Data Axle UK", sectors: ["Company Data", "Marketing", "Sales"], stage: "Reported in Market", stageTone: "reported" },
    ],
  },
  comps: {
    total: 14,
    items: [
      { id: "c1", target: "Company Watch", subtitle: "November 18, 2026 · to Red Flag Alert", evGbpM: 38, evRevenue: "3.1x", evRevenueBasis: "LTM", evEbitda: "11.8x", evEbitdaBasis: "LTM", logoColor: "#1F5FBF", logoText: "CW" },
      { id: "c2", target: "Black Swan Data", subtitle: "August 21, 2026 · to Livingbridge", evGbpM: 190, evRevenue: "4.2x", evRevenueBasis: "LFY", evEbitda: null, logoColor: "#3D4657", logoText: "BS" },
      { id: "c3", target: "Beauhurst", subtitle: "October 2, 2026 · to Mobeus", evGbpM: 95, evRevenue: "5.6x", evRevenueBasis: "Fwd", evEbitda: null, logoColor: "#0F7040", logoText: "B" },
      { id: "c4", target: "Creditsafe", subtitle: "June 9, 2021 · to Bain Capital", evGbpM: 1850, evRevenue: "8.1x", evRevenueBasis: "LFY", evEbitda: "21.4x", evEbitdaBasis: "LFY", logoColor: "#C2453C", logoText: "C" },
      { id: "c5", target: "Kompass UK", subtitle: "March 3, 2020 · to Inflexion", evGbpM: 64, evRevenue: "2.4x", evRevenueBasis: "LTM", evEbitda: "9.6x", evEbitdaBasis: "LTM", logoColor: "#7A5BD0", logoText: "K" },
      { id: "c6", target: "Bureau van Dijk", subtitle: "May 15, 2017 · to Moody's", evGbpM: 3270, evRevenue: "11.4x", evRevenueBasis: "LFY", evEbitda: "26.9x", evEbitdaBasis: "LFY", logoColor: "#182A9B", logoText: "BvD" },
    ],
  },
  composition: {
    entityType: [
      { label: "Companies", count: 58, color: "var(--lp-blue-500)" },
      { label: "Investors", count: 4, color: "var(--lp-purple-dot)" },
      { label: "Advisors", count: 3, color: "var(--lp-teal-dot)" },
    ],
    ownership: [
      { label: "Private", count: 29, color: "#9AA6BE" },
      { label: "PE-owned", count: 14, color: "var(--lp-purple-dot)" },
      { label: "VC-backed", count: 9, color: "var(--lp-pos-dot)" },
      { label: "Subsidiary", count: 4, color: "var(--lp-warn-dot)" },
      { label: "Public", count: 2, color: "var(--lp-blue-500)" },
    ],
    secondarySectors: [
      { label: "Credit & Risk Data", count: 17, color: "var(--lp-blue-500)" },
      { label: "Sales & Marketing Data", count: 12, color: "var(--lp-purple-dot)" },
      { label: "KYC / KYB", count: 9, color: "var(--lp-teal-dot)" },
      { label: "Private Company Data", count: 7, color: "var(--lp-pos-dot)" },
      { label: "ESG Data", count: 5, color: "var(--lp-warn-dot)" },
    ],
  },
  mostActive: {
    investors: [
      { name: "Livingbridge", detail: "Black Swan Data, Red Flag Alert, Endole +1", countLabel: "4 companies" },
      { name: "Mobeus Equity Partners", detail: "Beauhurst, Company Watch, Juniper", countLabel: "3 companies" },
      { name: "Bain Capital", detail: "Creditsafe, Data Axle UK", countLabel: "2 companies" },
      { name: "Inflexion", detail: "Kompass UK, Dun & Bradstreet UK", countLabel: "2 companies" },
    ],
    advisors: [
      { name: "Arma Partners", detail: "Advised on 5 list deals", countLabel: "5 deals" },
      { name: "Goldman Sachs", detail: "Advised on 3 list deals", countLabel: "3 deals" },
      { name: "Cavendish", detail: "Advised on 3 list deals", countLabel: "3 deals" },
      { name: "KPMG", detail: "Advised on 2 list deals", countLabel: "2 deals" },
    ],
  },
  alerts: { newEntity: true, news: true, insights: true, events: true, inApp: true, dailyDigest: true },
};
