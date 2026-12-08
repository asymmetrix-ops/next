"use client";

import { useParams } from "next/navigation";
import { useState, useEffect, useCallback, useRef } from "react";
import AppShell from "@/components/layout/AppShell";
import Footer from "@/components/Footer";
import { FollowButton } from "@/components/FollowButton";
import {
  BellIcon,
  ArrowUpTrayIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { useAdvisorProfile } from "../../../hooks/useAdvisorProfile";
import {
  formatCurrency,
  formatDate,
  getAdvisorYearFoundedDisplay,
} from "../../../utils/advisorHelpers";
import { DescriptionCard } from "@/components/redesign/DescriptionCard";
import { LinkPanel, T } from "@/components/redesign/primitives";
import { normalizeLinkedInProfileUrl } from "@/lib/linkedinUrl";
import type { AdvisorIndividual } from "@/types/advisor";
import { formatJobTitlesFromId } from "@/utils/individualHelpers";
import {
  EntityLogoTile,
  EntityProfileHeader,
  profileHeaderOutlineButtonStyle,
  profileHeaderPrimaryButtonStyle,
} from "@/components/profile/EntityProfileHeader";
import { readEntityLogo } from "@/lib/companyLogo";
import { AdvisorOverviewCard } from "@/components/advisors/AdvisorOverviewCard";
import { useAdvisorDealCounts } from "@/hooks/useAdvisorDealCounts";
import { AdvisorPeopleCard } from "@/components/advisors/AdvisorPeopleCard";
import {
  AdvisorDealsProfilePanel,
  type AdvisorDealEvent,
} from "@/components/advisors/AdvisorDealsProfilePanel";
import { CountryFlagImg } from "@/components/corporate-events/CorporateEventPartyLink";
import { readHqCountryIso2, COUNTRY_FLAG_INLINE_SIZE_PX } from "@/lib/dealRadar";
import { InsightsCard } from "@/components/redesign/InsightsCard";
import CompanyNewsSummaryCard from "@/components/company/CompanyNewsSummaryCard";
import CompanyNewsTab from "@/components/company/CompanyNewsTab";
import CompanyInsightsTab from "@/components/company/CompanyInsightsTab";
import {
  fetchCompanyNewsSummary,
  fetchCompanyTopStoriesSummary,
  type CompanyNewsSummary,
} from "@/lib/companyNews";
import {
  EMPTY_COMPANY_INSIGHTS,
  companyInsightsOrdered,
  companyInsightsTotal,
  fetchCompanyInsights,
  type CompanyInsights,
} from "@/lib/companyInsights";
import { ScopedCorporateEventsPanel } from "@/components/corporate-events/ScopedCorporateEventsPanel";
import { AdvisorActiveMandatesProfilePanel } from "@/components/advisors/AdvisorActiveMandatesProfilePanel";
import type { Advisor, AdvisorActiveMandate, AdvisorRoleRef } from "../../../types/advisor";

interface LinkedInHistory {
  date: string;
  employees_count: number;
}

function formatWebsiteDisplayLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.replace(/^www\./i, "");
    const path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
    return path ? `${host}${path}` : host;
  } catch {
    return trimmed
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .replace(/\/$/, "");
  }
}

type AdvisorTab =
  | "Summary"
  | "Deals Advised"
  | "Active Mandates"
  | "Key People"
  | "News"
  | "Insights & Analysis";

/** Rows shown on each Summary card before "View all" opens its tab. */
const SUMMARY_ROWS = 3;

export default function AdvisorProfilePage() {
  const params = useParams();
  const advisorId = parseInt(params.param as string);
  const descriptionRef = useRef<HTMLDivElement>(null);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<AdvisorTab>("Summary");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [linkedInHistory, setLinkedInHistory] = useState<LinkedInHistory[]>([]);
  // Roles fetched from the LinkedIn/company endpoint (includes job titles)
  interface RoleItem {
    id: number;
    individuals_id: number;
    Individual_text?: string;
    advisor_individuals?: string;
    job_titles_id?: unknown;
    _job_titles?: unknown;
    job_titles?: unknown;
    linkedin_URL?: string;
    linkedin_url?: string;
    LinkedIn_URL?: string;
  }
  const [rolesCurrent, setRolesCurrent] = useState<RoleItem[]>([]);
  const [rolesPast, setRolesPast] = useState<RoleItem[]>([]);

  const resolvePersonLinkedIn = (role: RoleItem): string | undefined => {
    for (const raw of [role.linkedin_URL, role.linkedin_url, role.LinkedIn_URL]) {
      const url = typeof raw === "string" ? raw.trim() : "";
      if (url) return url;
    }
    return undefined;
  };

  const formatRoleTitles = (role: RoleItem): string =>
    formatJobTitlesFromId(role.job_titles_id, role._job_titles ?? role.job_titles);

  const dealCounts = useAdvisorDealCounts(advisorId);

  // News and Insights & Analysis: same endpoints as the company profile (an advisor is a company record)
  const [newsSummary, setNewsSummary] = useState<CompanyNewsSummary | null>(null);
  const [topStories, setTopStories] = useState<CompanyNewsSummary | null>(null);
  const [insights, setInsights] = useState<CompanyInsights>(EMPTY_COMPANY_INSIGHTS);
  useEffect(() => {
    if (!Number.isFinite(advisorId) || advisorId <= 0) return;
    const ac = new AbortController();
    setNewsSummary(null);
    setTopStories(null);
    setInsights(EMPTY_COMPANY_INSIGHTS);
    fetchCompanyNewsSummary(advisorId, ac.signal)
      .then(async (n) => {
        if (ac.signal.aborted) return;
        setNewsSummary(n);
        if (n.show && n.top_count > 0) {
          try {
            const t = await fetchCompanyTopStoriesSummary(advisorId, n.top_count, ac.signal);
            if (!ac.signal.aborted) setTopStories(t);
          } catch {
            /* card stays hidden */
          }
        }
      })
      .catch(() => undefined);
    fetchCompanyInsights(advisorId, [], ac.signal)
      .then((r) => !ac.signal.aborted && setInsights(r))
      .catch(() => undefined);
    return () => ac.abort();
  }, [advisorId]);

  const { advisorData, corporateEvents, loading, error } = useAdvisorProfile({
    advisorId,
  });

  /**
   * People listed on the advisor profile (`get_the_advisor_new_company`).
   * That endpoint returns one `Advisors_individuals` list with a per-row
   * `Status` ("Current" / "Past"); split lists are used when present.
   */
  const profileIndividualsFor = (which: "current" | "past"): AdvisorIndividual[] => {
    const split =
      which === "current"
        ? advisorData?.Advisors_individuals_current
        : advisorData?.Advisors_individuals_past;
    if (split?.length) return split;
    return (advisorData?.Advisors_individuals ?? []).filter((individual) => {
      const isPast = String(individual.Status ?? "").trim().toLowerCase() === "past";
      return which === "past" ? isPast : !isPast;
    });
  };

  const profileTitles = (individual: AdvisorIndividual): string =>
    formatJobTitlesFromId(individual.job_titles_id, individual._job_titles);

  /** Titles for a person from the profile list, matched by individual id. */
  const profileTitlesByIndividualId = (individualId?: number): string => {
    if (!individualId) return "";
    const match = (advisorData?.Advisors_individuals ?? []).find(
      (individual) => individual.individuals_id === individualId
    );
    return match ? profileTitles(match) : "";
  };


  // Removed: handleAdvisorClick (replaced with createClickableElement in list)

  // Replaced corporate event navigation with right-clickable links via createClickableElement

  // Removed unused handler; replaced by mailto link button

  const coerceUnknownToArray = (raw: unknown): unknown[] => {
    if (Array.isArray(raw)) return raw;
    if (raw === null || raw === undefined) return [];
    if (typeof raw !== "string") return [];
    const trimmed = raw.trim();
    if (!trimmed || trimmed === "[]") return [];
    try {
      const normalized = trimmed.replace(/\\u0022/g, '"');
      const parsed = JSON.parse(normalized) as unknown;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const buildAdvisorPageSnapshot = () => {
    const safeEvents: AdvisorDealEvent[] = Array.isArray(corporateEvents)
      ? (corporateEvents as unknown as AdvisorDealEvent[])
      : [];

    const baseUrl =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://www.asymmetrixintelligence.com";
    const pagePath = `/advisor/${advisorId}`;
    const pageUrl = `${baseUrl}${pagePath}`;

    const env =
      process.env.NEXT_PUBLIC_ENVIRONMENT ||
      process.env.NEXT_PUBLIC_VERCEL_ENV ||
      "unknown";

    const advisor = advisorData?.Advisor;
    const loc = advisor?._locations;
    const hqFormatted = `${loc?.City || ""}, ${loc?.State__Province__County || ""}, ${
      loc?.Country || ""
    }`
      .replace(/^,\s*/, "")
      .replace(/,\s*$/, "");

    const linkedInNew = advisor?._linkedin_data_of_new_company as
      | { linkedin_logo?: string; linkedin_employee?: number; linkedin_emp_date?: string }
      | undefined;
    const linkedInLegacy = advisor?.linkedin_data as
      | { LinkedIn_URL?: string; LinkedIn_Employee?: number; LinkedIn_Emp__Date?: string; linkedin_logo?: string }
      | undefined;

    const normalizedDeals = safeEvents.map((event) => {
      const companyAdvisedId = event.company_advised_id ?? null;
      const companyAdvisedName = (event.company_advised_name || "").trim() || null;
      const companyAdvisedRole = (event.company_advised_role || "").trim() || null;

      const roleLc = String(companyAdvisedRole || "").toLowerCase();
      const companyAdvisedPath =
        companyAdvisedId && companyAdvisedName
          ? roleLc.includes("investor")
            ? `/investors/${companyAdvisedId}`
            : `/company/${companyAdvisedId}`
          : null;

      const currency = (event.currency_name || "").trim() || null;
      const value = event.enterprise_value_m ?? null;
      const evFormatted =
        value === null || value === undefined || value === ""
          ? "-"
          : currency
          ? formatCurrency(String(value), currency)
          : String(value);

      const sectorsArr = coerceUnknownToArray(event.primary_sectors as unknown).map(
        (s) => {
          const obj = s as {
            id?: number;
            sector_name?: string;
            sector_importance?: string;
            is_derived?: boolean;
          };
          return {
            id: typeof obj.id === "number" ? obj.id : null,
            sector_name: obj.sector_name ?? null,
            sector_importance: obj.sector_importance ?? null,
            is_derived: typeof obj.is_derived === "boolean" ? obj.is_derived : null,
          };
        }
      );

      const advisorIndividualsArr = coerceUnknownToArray(
        event.advisor_individuals as unknown
      ).map((p) => {
        const obj = p as { id?: number; name?: string };
        return {
          id: typeof obj.id === "number" ? obj.id : null,
          name: obj.name ?? null,
        };
      });

      const otherAdvisorsArr = coerceUnknownToArray(event.other_advisors as unknown).map(
        (a) => {
          const obj = a as {
            id?: number;
            advisor_company_id?: number;
            advisor_company_name?: string;
            individuals_id?: number[];
          };
          return {
            id: typeof obj.id === "number" ? obj.id : null,
            advisor_company_id:
              typeof obj.advisor_company_id === "number" ? obj.advisor_company_id : null,
            advisor_company_name: obj.advisor_company_name ?? null,
            individuals_id: Array.isArray(obj.individuals_id) ? obj.individuals_id : null,
          };
        }
      );

      return {
        id: event.id,
        description: event.description ?? null,
        announcement_date: event.announcement_date ?? null,
        announcement_date_display: event.announcement_date
          ? formatDate(event.announcement_date)
          : "-",
        deal_type: event.deal_type ?? null,
        company_advised: {
          id: companyAdvisedId,
          name: companyAdvisedName,
          role: companyAdvisedRole,
        },
        enterprise_value: {
          value_m: value,
          currency_name: currency,
          formatted: evFormatted,
        },
        sectors: sectorsArr,
        advisor_individuals: advisorIndividualsArr,
        other_advisors: otherAdvisorsArr,
        links: {
          corporate_event_path: `/corporate-event/${event.id}`,
          company_advised_path: companyAdvisedPath,
        },
      };
    });

    const buildPeopleLists = () => {
      const fallbacksUsed: string[] = [];

      const fromRoles = (roles: RoleItem[]) =>
        roles.map((role) => {
          const titles =
            formatRoleTitles(role) || profileTitlesByIndividualId(role.individuals_id);
          return {
            id: role.id,
            individual_id: role.individuals_id,
            name:
              (role.advisor_individuals || role.Individual_text || "").trim() || "Unknown",
            job_titles: titles ? titles.split(", ") : [],
            linkedin_url: resolvePersonLinkedIn(role) ?? null,
          };
        });

      const fromProfileIndividuals = (arr: AdvisorIndividual[]) =>
        arr.map((individual) => {
          const titles = profileTitles(individual);
          return {
            id: individual.id,
            individual_id: individual.individuals_id,
            name: (individual.advisor_individuals || "").trim() || "Unknown",
            job_titles: titles ? titles.split(", ") : [],
            linkedin_url: individual.linkedin_URL?.trim() || null,
          };
        });

      let current: ReturnType<typeof fromProfileIndividuals> = [];
      let past: ReturnType<typeof fromProfileIndividuals> = [];

      if (rolesCurrent.length > 0) {
        current = fromRoles(rolesCurrent);
      } else if (profileIndividualsFor("current").length > 0) {
        current = fromProfileIndividuals(profileIndividualsFor("current"));
        fallbacksUsed.push("advisor_profile_current");
      }

      if (rolesPast.length > 0) {
        past = fromRoles(rolesPast);
      } else if (profileIndividualsFor("past").length > 0) {
        past = fromProfileIndividuals(profileIndividualsFor("past"));
        fallbacksUsed.push("advisor_profile_past");
      }

      return { current, past, fallbacksUsed };
    };

    const { current, past, fallbacksUsed } = buildPeopleLists();

    return {
      schema_version: "1.0.0",
      captured_at: new Date().toISOString(),
      source: {
        app: "asymmetrix-nextjs",
        environment: env,
        page_path: pagePath,
        page_url: pageUrl,
        advisor_id: advisorId,
      },
      advisor: {
        id: advisor?.id ?? advisorId,
        name: advisor?.name ?? "",
        description: advisor?.description ?? null,
        website_url: advisor?.url ?? null,
        year_founded_display: advisor ? getAdvisorYearFoundedDisplay(advisor) : "-",
        hq: {
          city: loc?.City ?? null,
          state_province_county: loc?.State__Province__County ?? null,
          country: loc?.Country ?? null,
          formatted: hqFormatted,
        },
        linkedin: {
          logo_base64_jpeg: linkedInNew?.linkedin_logo || linkedInLegacy?.linkedin_logo || null,
          employee_count:
            typeof linkedInNew?.linkedin_employee === "number"
              ? linkedInNew.linkedin_employee
              : typeof linkedInLegacy?.LinkedIn_Employee === "number"
              ? linkedInLegacy.LinkedIn_Employee
              : null,
          employee_count_date: linkedInNew?.linkedin_emp_date || linkedInLegacy?.LinkedIn_Emp__Date || null,
          linkedin_url: linkedInLegacy?.LinkedIn_URL || null,
        },
        portfolio_companies_count: advisorData?.Portfolio_companies_count ?? 0,
      },
      deals_advised: {
        total_count: safeEvents.length,
        filtered_count: safeEvents.length,
        active_filters: {
          primary_sector_ids: [],
          secondary_sector_ids: [],
        },
        items: normalizedDeals,
      },
      linkedin_history: {
        monthly_employee_counts: linkedInHistory.map((x) => ({
          date: x.date,
          employees_count: x.employees_count,
        })),
      },
      active_mandates: Array.isArray(advisorData?.Active_Mandates)
        ? advisorData.Active_Mandates
        : [],
      advisor_people: {
        current,
        past,
        sources: {
          preferred: "linkedin_company_endpoint_roles",
          fallbacks_used: fallbacksUsed,
        },
      },
      deal_filter_option_lists: {
        primary_sectors: [],
        secondary_sectors: [],
      },
    };
  };

  const exportAdvisorPdf = async () => {
    if (!advisorData?.Advisor) return;
    setExportingPdf(true);
    try {
      const payload = { advisor: buildAdvisorPageSnapshot() };
      const res = await fetch(
        "https://asymmetrix-pdf-service.fly.dev/api/export-advisor-pdf?version=v2",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(
          `PDF export failed: ${res.status} ${res.statusText}${text ? ` — ${text}` : ""}`
        );
      }
      const blob = await res.blob();
      const urlObj = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = urlObj;
      const safeNamePart = (input: string) =>
        input
          .trim()
          .replace(/[^a-zA-Z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 60)
          .toLowerCase();
      const advisorName = String(advisorData.Advisor?.name || "").trim();
      const date = new Date().toISOString().slice(0, 10);
      const namePart = safeNamePart(advisorName) || `advisor-${advisorId}`;
      a.download = `${namePart}-${date}.pdf`;
      a.click();
      URL.revokeObjectURL(urlObj);
    } catch (e) {
      console.error("Export PDF failed:", e);
    } finally {
      setExportingPdf(false);
    }
  };

  // Fetch LinkedIn history data using the same API pattern as company page
  const fetchLinkedInHistory = useCallback(async () => {
    try {
      const token = localStorage.getItem("asymmetrix_auth_token");

      const response = await fetch(
        `https://xdil-abvj-o7rq.e2.xano.io/api:GYQcK4au:develop/Get_new_company/${advisorId}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            ...(token && { Authorization: `Bearer ${token}` }),
          },
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error(
          `LinkedIn History API request failed: ${response.statusText}`
        );
      }

      const data = await response.json();
      console.log("Advisor LinkedIn history API response:", data);

      // Extract employee count data from the same field as company page
      const employeeData =
        data.Company?._companies_employees_count_monthly || [];

      // Transform the data to match our interface - same format as company page
      const historyData = employeeData.map(
        (item: { date?: string; employees_count?: number }) => ({
          date: item.date || "",
          employees_count: item.employees_count || 0,
        })
      );

      setLinkedInHistory(historyData);

      // Capture roles (with job titles) if provided by this endpoint
      const currentRoles: RoleItem[] = Array.isArray(
        data.Managmant_Roles_current
      )
        ? data.Managmant_Roles_current
        : [];
      const pastRoles: RoleItem[] = Array.isArray(data.Managmant_Roles_past)
        ? data.Managmant_Roles_past
        : [];
      setRolesCurrent(currentRoles);
      setRolesPast(pastRoles);
    } catch (err) {
      console.error("Error fetching advisor LinkedIn history:", err);
    }
  }, [advisorId]);

  useEffect(() => {
    if (advisorId) {
      fetchLinkedInHistory();
    }
  }, [advisorId, fetchLinkedInHistory]);

  // Update page title when advisor data is loaded
  useEffect(() => {
    if (advisorData?.Advisor?.name && typeof document !== "undefined") {
      document.title = `Asymmetrix – ${advisorData.Advisor.name}`;
    }
  }, [advisorData?.Advisor?.name]);

  if (loading) {
    return (
      <AppShell>
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", backgroundColor: T.paper, fontFamily: T.sans }}>
          <div style={{ flex: 1, padding: 32, display: "flex", justifyContent: "center", alignItems: "center", color: T.muted }}>
            Loading advisor data…
          </div>
          <Footer />
        </div>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", backgroundColor: T.paper, fontFamily: T.sans }}>
          <div style={{ flex: 1, padding: 32, display: "flex", justifyContent: "center", alignItems: "center" }}>
            <div style={{ textAlign: "center" }}>
              <h2 style={{ color: T.ink, fontFamily: T.sans }}>Error Loading Advisor</h2>
              <p style={{ color: T.muted }}>{error}</p>
            </div>
          </div>
          <Footer />
        </div>
      </AppShell>
    );
  }

  if (!advisorData) {
    return (
      <AppShell>
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", backgroundColor: T.paper, fontFamily: T.sans }}>
          <div style={{ flex: 1, padding: 32, display: "flex", justifyContent: "center", alignItems: "center", color: T.muted }}>
            Advisor not found
          </div>
          <Footer />
        </div>
      </AppShell>
    );
  }

  const { Advisor, Portfolio_companies_count } = advisorData;

  const extractAdvisorFocus = (advisor: Advisor): string[] => {
    const raw = advisor.primary_business_focus_id;
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item) => {
        const focus = item?.business_focus;
        return typeof focus === "string" ? focus.trim() : "";
      })
      .filter(Boolean);
  };

  const extractAdvisorType = (advisor: Advisor): string | null => {
    const roleLists: AdvisorRoleRef[][] = [];
    if (Array.isArray(advisor._advisor_roles)) roleLists.push(advisor._advisor_roles);
    if (Array.isArray(advisor.advisor_roles)) roleLists.push(advisor.advisor_roles);

    for (const roles of roleLists) {
      for (const role of roles) {
        const label =
          role.role_name?.trim() ||
          role.advisor_role?.trim() ||
          role.name?.trim() ||
          role.counterparty_status?.trim();
        if (label) return label;
      }
    }

    const focus = extractAdvisorFocus(advisor);
    return focus[0] ?? null;
  };

  const extractAdvisorOwnership = (advisor: Advisor): string | null => {
    return advisor._ownership_type?.ownership?.trim() || null;
  };

  const extractAdvisorTicker = (advisor: Advisor): string | null => {
    const ticker = advisor.ticker ?? advisor.Ticker;
    return typeof ticker === "string" && ticker.trim() ? ticker.trim() : null;
  };

  const extractAdvisorStatus = (advisor: Advisor): string => {
    const lifecycle = advisor.Lifecycle_stage?.Lifecycle_Stage?.trim();
    if (lifecycle) return lifecycle;
    const status = advisor.status?.trim();
    if (status) return status;
    return "Active";
  };

  const hq = `${Advisor._locations?.City || ""}, ${
    Advisor._locations?.State__Province__County || ""
  }, ${Advisor._locations?.Country || ""}`
    .replace(/^,\s*/, "")
    .replace(/,\s*$/, "");

  const safeEvents: AdvisorDealEvent[] = Array.isArray(corporateEvents)
    ? (corporateEvents as unknown as AdvisorDealEvent[])
    : [];

  const mapRolePeople = (roles: RoleItem[]) =>
    roles.map((role) => ({
      id: role.id,
      name: role.advisor_individuals || role.Individual_text || "Unknown",
      role: formatRoleTitles(role) || profileTitlesByIndividualId(role.individuals_id),
      individualId: role.individuals_id,
      linkedinUrl: resolvePersonLinkedIn(role),
    }));

  const mapProfilePeople = (individuals: AdvisorIndividual[]) =>
    individuals.map((individual) => ({
      id: individual.id,
      name: individual.advisor_individuals,
      role: profileTitles(individual),
      individualId: individual.individuals_id,
      linkedinUrl: normalizeLinkedInProfileUrl(individual.linkedin_URL) ?? undefined,
    }));

  const peopleCurrent =
    rolesCurrent.length > 0
      ? mapRolePeople(rolesCurrent)
      : mapProfilePeople(profileIndividualsFor("current"));

  const peoplePast =
    rolesPast.length > 0
      ? mapRolePeople(rolesPast)
      : mapProfilePeople(profileIndividualsFor("past"));

  const linkedinUrl = normalizeLinkedInProfileUrl(Advisor.linkedin_data?.LinkedIn_URL);
  const activeMandates: AdvisorActiveMandate[] = Array.isArray(advisorData.Active_Mandates)
    ? advisorData.Active_Mandates
    : [];

  const showNews = Boolean(newsSummary?.show);
  const showNewsCard = Boolean(topStories?.show);
  const insightsTotal = companyInsightsTotal(insights);
  const insightsOrdered = companyInsightsOrdered(insights);
  const hasDeals = safeEvents.length > 0;
  const hasMandates = activeMandates.length > 0;
  const hasPeople = peopleCurrent.length + peoplePast.length > 0;
  const hasDescription = Boolean(Advisor.description?.trim());

  // Tabs appear only when they have data
  const tabDefs: Array<{ id: AdvisorTab; label: string; count?: number }> = [
    { id: "Summary", label: "Summary" },
  ];
  if (hasDeals) tabDefs.push({ id: "Deals Advised", label: "Deals Advised", count: safeEvents.length });
  if (hasMandates) tabDefs.push({ id: "Active Mandates", label: "Active Mandates", count: activeMandates.length });
  if (hasPeople) tabDefs.push({ id: "Key People", label: "Key People", count: peopleCurrent.length + peoplePast.length });
  if (showNews && newsSummary) tabDefs.push({ id: "News", label: "News", count: newsSummary.total });
  if (insightsTotal > 0) tabDefs.push({ id: "Insights & Analysis", label: "Insights & Analysis", count: insightsTotal });
  const currentTab: AdvisorTab = tabDefs.some((t) => t.id === activeTab) ? activeTab : "Summary";
  const openTab = (tab: AdvisorTab) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hqCountryIso2 = readHqCountryIso2(Advisor as unknown as Record<string, unknown>);

  const styles = {
    container: {
      backgroundColor: T.paper,
      fontFamily: T.sans,
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column" as const,
    },
    maxWidth: {
      width: "100%",
      maxWidth: "100%",
      padding: "18px",
      flex: 1,
      display: "flex",
      flexDirection: "column" as const,
      boxSizing: "border-box" as const,
    },
  };

  // Main column (2/3) and right rail (1/3) stack independently
  const responsiveCss = `
    .advisor-detail-page { overflow-x: hidden; }
    .advisor-summary-grid {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      gap: 12px;
      align-items: start;
      max-width: 100%;
    }
    .advisor-summary-col { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
    .advisor-summary-top { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); gap: 12px; align-items: stretch; }
    .advisor-summary-top > * { min-width: 0; display: flex; flex-direction: column; }
    @media (max-width: 900px) {
      .advisor-summary-grid, .advisor-summary-top { grid-template-columns: 1fr; }
    }
  `;

  const reportMailTo = `mailto:asymmetrix@asymmetrixintelligence.com?subject=${encodeURIComponent(
    `Contribute Advisor Data – ${Advisor.name} (ID ${Advisor.id})`
  )}&body=${encodeURIComponent(
    "Please describe the data you would like to contribute for this advisor page."
  )}`;

  return (
    <AppShell>
    <div className="advisor-detail-page" style={styles.container}>
      <EntityProfileHeader
        sticky
        logo={<EntityLogoTile logos={[readEntityLogo(Advisor)]} name={Advisor.name} />}
        title={Advisor.name}
        titleAdornment={
          <CountryFlagImg iso2={hqCountryIso2} size={COUNTRY_FLAG_INLINE_SIZE_PX * 1.5} />
        }
        actions={
          <>
            {Advisor?.id != null && Number.isFinite(Advisor.id) && (
              <FollowButton
                followKey="followed_advisors"
                entityId={Advisor.id}
                entityType="advisor"
                label="Advisor"
                icon={<BellIcon width={15} height={15} strokeWidth={2} aria-hidden />}
              />
            )}
            <button
              type="button"
              onClick={exportAdvisorPdf}
              disabled={exportingPdf || !advisorData?.Advisor}
              style={{
                ...profileHeaderOutlineButtonStyle,
                cursor: exportingPdf || !advisorData?.Advisor ? "not-allowed" : "pointer",
              }}
            >
              <ArrowUpTrayIcon width={15} height={15} strokeWidth={2} aria-hidden />
              {exportingPdf ? "Exporting…" : "Export PDF"}
            </button>
            <a
              href={reportMailTo}
              target="_blank"
              rel="noopener noreferrer"
              style={profileHeaderPrimaryButtonStyle}
            >
              <PlusIcon width={15} height={15} strokeWidth={2} aria-hidden />
              Contribute Data
            </a>
          </>
        }
        tabs={tabDefs}
        activeTab={currentTab}
        onTabChange={(id) => setActiveTab(id as AdvisorTab)}
      />

      <main style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <div className="advisor-detail-content" style={styles.maxWidth}>
          {currentTab === "Deals Advised" ? (
            <ScopedCorporateEventsPanel advisorId={advisorId} embedded />
          ) : currentTab === "Active Mandates" ? (
            <LinkPanel>
              <AdvisorActiveMandatesProfilePanel mandates={activeMandates} />
            </LinkPanel>
          ) : currentTab === "Key People" ? (
            <AdvisorPeopleCard
              current={peopleCurrent}
              past={peoplePast}
              dealCounts={dealCounts}
              advisorId={advisorId}
            />
          ) : currentTab === "News" ? (
            <CompanyNewsTab companyId={advisorId} />
          ) : currentTab === "Insights & Analysis" ? (
            <CompanyInsightsTab insights={insights} companyName={Advisor.name?.trim() || "Advisor"} />
          ) : (
            <div className="advisor-summary-grid">
              <div className="advisor-summary-col">
                <div className="advisor-summary-top">
                  <div>
                    <AdvisorOverviewCard
                      fillGridCell
                      compact
                      type={extractAdvisorType(Advisor)}
                      focus={extractAdvisorFocus(Advisor)}
                      yearFounded={getAdvisorYearFoundedDisplay(Advisor)}
                      website={Advisor.url}
                      websiteLabel={
                        Advisor.url?.trim() ? formatWebsiteDisplayLabel(Advisor.url) : undefined
                      }
                      hq={hq || undefined}
                      linkedinUrl={linkedinUrl}
                      ownership={extractAdvisorOwnership(Advisor)}
                      ticker={extractAdvisorTicker(Advisor)}
                      status={extractAdvisorStatus(Advisor)}
                      transactionsAdvised={Portfolio_companies_count}
                    />
                  </div>
                  {hasDescription ? (
                    <div>
                      <DescriptionCard
                        text={Advisor.description ?? ""}
                        expanded={isDescriptionExpanded}
                        onToggleExpand={() => setIsDescriptionExpanded((e) => !e)}
                        contentRef={descriptionRef}
                        fillGridCell={!isDescriptionExpanded}
                      />
                    </div>
                  ) : null}
                </div>

                {hasDeals ? (
                  <LinkPanel className="advisor-deals-v3-card">
                    <AdvisorDealsProfilePanel
                      variant="summary"
                      events={safeEvents}
                      totalCount={safeEvents.length}
                      advisorId={advisorId}
                      pageSize={SUMMARY_ROWS}
                      onViewAll={() => openTab("Deals Advised")}
                    />
                  </LinkPanel>
                ) : null}

                {insightsTotal > 0 ? (
                  <InsightsCard
                    previewCount={SUMMARY_ROWS}
                    articles={insightsOrdered.slice(0, SUMMARY_ROWS)}
                    loading={false}
                    totalCount={insightsTotal}
                    rangeStart={1}
                    rangeEnd={Math.min(SUMMARY_ROWS, insightsTotal)}
                    canPrev={false}
                    canNext={false}
                    onPrev={() => undefined}
                    onNext={() => undefined}
                    onBrowseAll={() => openTab("Insights & Analysis")}
                    companyId={advisorId}
                    companyName={Advisor.name}
                  />
                ) : null}
              </div>

              <div className="advisor-summary-col">
                {hasMandates ? (
                  <LinkPanel className="advisor-active-mandates-v3-card">
                    <AdvisorActiveMandatesProfilePanel
                      mandates={activeMandates}
                      limit={SUMMARY_ROWS}
                      onViewAll={() => openTab("Active Mandates")}
                    />
                  </LinkPanel>
                ) : null}
                {peopleCurrent.length > 0 ? (
                  <AdvisorPeopleCard
                    current={peopleCurrent}
                    past={peoplePast}
                    dealCounts={dealCounts}
                    advisorId={advisorId}
                    summaryLimit={SUMMARY_ROWS}
                    onViewAll={() => openTab("Key People")}
                  />
                ) : null}
                {showNewsCard && topStories ? (
                  <CompanyNewsSummaryCard
                    summary={topStories}
                    fillHeight={false}
                    onViewAll={() => openTab("News")}
                  />
                ) : null}
              </div>
            </div>
          )}
        </div>
        <style dangerouslySetInnerHTML={{ __html: responsiveCss }} />
      </main>

      <Footer />
    </div>
    </AppShell>
  );
}
