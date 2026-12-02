import type {
  EmailAlert,
  EmailAlertFilters,
  EmailScope,
  EmailSection,
} from "@/types/emailAlerts";

export const EMAIL_SECTION_OPTIONS: ReadonlyArray<{
  value: EmailSection;
  label: string;
}> = [
  { value: "corporate_events", label: "Corporate Events" },
  { value: "insights_analysis", label: "Insights & Analysis" },
  { value: "deal_radar", label: "Deal Radar" },
  { value: "news", label: "News" },
];

export const EMAIL_SCOPE_OPTIONS: ReadonlyArray<{
  value: EmailScope;
  label: string;
}> = [
  { value: "all", label: "All companies" },
  { value: "follow", label: "Companies I follow" },
  { value: "portfolio", label: "My Portfolio" },
  { value: "list", label: "A list" },
];

export const EMAIL_FREQUENCY_OPTIONS: ReadonlyArray<{
  value: EmailAlert["email_frequency"];
  label: string;
}> = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "as_added", label: "As they are added" },
];

export const WEEKDAY_OPTIONS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

// Common timezones with user-friendly labels, sorted by UTC offset (west to east)
export const COMMON_TIMEZONES: ReadonlyArray<{ value: string; label: string }> = [
  // UTC
  { value: "UTC", label: "UTC" },
  
  // UTC-8 to UTC-5 (Americas - Pacific to Eastern)
  { value: "America/Los_Angeles", label: "Los Angeles (PST/PDT)" },
  { value: "America/Vancouver", label: "Vancouver (PST/PDT)" },
  { value: "America/Denver", label: "Denver (MST/MDT)" },
  { value: "America/Chicago", label: "Chicago (CST/CDT)" },
  { value: "America/Mexico_City", label: "Mexico City (CST/CDT)" },
  { value: "America/New_York", label: "New York (EST/EDT)" },
  { value: "America/Toronto", label: "Toronto (EST/EDT)" },
  
  // UTC-3 (South America)
  { value: "America/Sao_Paulo", label: "São Paulo (BRT/BRST)" },
  
  // UTC+0 (Europe/Africa)
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Dublin", label: "Dublin (GMT/IST)" },
  
  // UTC+1 (Europe)
  { value: "Europe/Paris", label: "Paris (CET/CEST)" },
  { value: "Europe/Berlin", label: "Berlin (CET/CEST)" },
  { value: "Europe/Rome", label: "Rome (CET/CEST)" },
  { value: "Europe/Madrid", label: "Madrid (CET/CEST)" },
  { value: "Europe/Amsterdam", label: "Amsterdam (CET/CEST)" },
  { value: "Europe/Zurich", label: "Zurich (CET/CEST)" },
  { value: "Europe/Stockholm", label: "Stockholm (CET/CEST)" },
  
  // UTC+2 (Europe/Africa/Middle East)
  { value: "Africa/Johannesburg", label: "Johannesburg (SAST)" },
  { value: "Asia/Jerusalem", label: "Jerusalem (IST/IDT)" },
  
  // UTC+3 to UTC+5 (Asia)
  { value: "Asia/Dubai", label: "Dubai (GST)" },
  { value: "Asia/Mumbai", label: "Mumbai (IST)" },
  
  // UTC+6 to UTC+9 (Asia)
  { value: "Asia/Bangkok", label: "Bangkok (ICT)" },
  { value: "Asia/Shanghai", label: "Shanghai (CST)" },
  { value: "Asia/Singapore", label: "Singapore (SGT)" },
  { value: "Asia/Hong_Kong", label: "Hong Kong (HKT)" },
  { value: "Asia/Seoul", label: "Seoul (KST)" },
  { value: "Asia/Tokyo", label: "Tokyo (JST)" },
  
  // UTC+10 to UTC+13 (Australia/Pacific)
  { value: "Australia/Sydney", label: "Sydney (AEDT/AEST)" },
  { value: "Australia/Melbourne", label: "Melbourne (AEDT/AEST)" },
  { value: "Pacific/Auckland", label: "Auckland (NZDT/NZST)" },
];

/** Sections a pre-existing combined "digest" alert covered (News came later). */
const LEGACY_DIGEST_SECTIONS: EmailSection[] = [
  "corporate_events",
  "insights_analysis",
  "deal_radar",
];

const SECTION_LABEL = Object.fromEntries(
  EMAIL_SECTION_OPTIONS.map((o) => [o.value, o.label])
) as Record<EmailSection, string>;

/** Company size presets (minimum LinkedIn employees); 0 = no minimum. */
export const MIN_EMPLOYEES_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: "Any size" },
  { value: 10, label: "10+ employees" },
  { value: 50, label: "50+ employees" },
  { value: 200, label: "200+ employees" },
  { value: 500, label: "500+ employees" },
  { value: 1000, label: "1,000+ employees" },
  { value: 5000, label: "5,000+ employees" },
];

/** Company size buckets, same ranges as the platform company size filter. */
export const EMPLOYEE_BUCKET_OPTIONS: { value: string; label: string }[] = [
  { value: "1-10", label: "1–10" },
  { value: "11-50", label: "11–50" },
  { value: "51-200", label: "51–200" },
  { value: "201-500", label: "201–500" },
  { value: "501-1000", label: "501–1,000" },
  { value: "1001-5000", label: "1,001–5,000" },
  { value: "5001+", label: "5,001+" },
];

export function sectionLabel(section: EmailSection): string {
  return SECTION_LABEL[section];
}

/** Editable view of one email (an alert row, or a draft that has no row yet). */
export interface EmailPref {
  /** Alert id; 0 while the email has not been created. */
  id: number;
  name: string;
  isActive: boolean;
  sections: EmailSection[];
  scope: EmailScope;
  listId: number | null;
  /** HQ country ISO2 codes; empty = all. */
  countries: string[];
  /** Primary sector ids; empty = all. */
  primarySectors: number[];
  /** Minimum company employees (LinkedIn count); 0 = no minimum. */
  minEmployees: number;
  /** Company size bucket ids; empty = all sizes. */
  employeeBuckets: string[];
  /** Corporate Events only; empty = all. */
  dealTypes: string[];
  fundingStages: string[];
  frequency: EmailAlert["email_frequency"];
  dayOfWeek: string | null;
  timezone: string;
  sendTime: string | null;
  /** True when the alert still carries followed-entity filters from the old editor. */
  hasLegacyEntityFilters: boolean;
}

export function isWeeklyNewsAlert(alert: EmailAlert): boolean {
  return alert.item_type === "weekly_news";
}

/**
 * Alerts shown in the editable list. Weekly News has its own fixed row, and the platform
 * notifications digest is switched in Settings → Notifications (one email per user).
 */
export function isListedAlert(alert: EmailAlert): boolean {
  return !isWeeklyNewsAlert(alert) && alert.item_type !== "platform_notifications";
}

function sectionsOf(alert: EmailAlert): EmailSection[] {
  const stored = alert.filters?.sections;
  if (stored && stored.length) return stored;
  if (alert.item_type === "digest") return LEGACY_DIGEST_SECTIONS;
  if (alert.item_type === "weekly_news") return ["news"];
  if (alert.item_type === "platform_notifications") return [];
  return [alert.item_type];
}

const LEGACY_ENTITY_KEYS = [
  "companies",
  "sectors",
  "individuals",
  "investors",
  "advisors",
] as const;

export function autoEmailName(
  pref: Pick<EmailPref, "sections" | "frequency" | "countries" | "primarySectors">,
  countryNames: string[] = [],
  sectorNames: string[] = []
): string {
  const all = pref.sections.length === EMAIL_SECTION_OPTIONS.length;
  const content = all
    ? "Digest"
    : pref.sections.length === 1
      ? sectionLabel(pref.sections[0])
      : pref.sections.map(sectionLabel).join(" + ") || "Digest";
  const prefix =
    countryNames.length === 1
      ? `${countryNames[0] === "United Kingdom" ? "UK" : countryNames[0]} `
      : sectorNames.length === 1
        ? `${sectorNames[0]} `
        : "";
  const cadence =
    pref.frequency === "weekly"
      ? "Weekly "
      : pref.frequency === "daily" && !prefix
        ? "Daily "
        : "";
  return `${cadence}${prefix}${content}`;
}

export function alertToPref(alert: EmailAlert): EmailPref {
  const filters = alert.filters ?? {};
  const pref: EmailPref = {
    id: alert.id,
    name: filters.name ?? "",
    isActive: alert.is_active,
    sections: sectionsOf(alert),
    scope: filters.scope ?? "all",
    listId: filters.list_id ?? null,
    countries: filters.countries ?? [],
    primarySectors: filters.primary_sectors ?? [],
    minEmployees: filters.min_employees ?? 0,
    employeeBuckets: filters.employee_buckets ?? [],
    dealTypes: filters.deal_types ?? [],
    fundingStages: filters.funding_stages ?? [],
    frequency: alert.email_frequency,
    dayOfWeek: alert.day_of_week,
    timezone: alert.timezone || "Europe/London",
    sendTime: alert.send_time_local,
    hasLegacyEntityFilters:
      !filters.scope &&
      LEGACY_ENTITY_KEYS.some((k) => (filters[k]?.length ?? 0) > 0),
  };
  if (!pref.name) pref.name = autoEmailName(pref);
  return pref;
}

/**
 * Turn an edited pref back into an alert. `base` is the stored alert (so
 * untouched fields, such as legacy entity filters, survive) or a blank one.
 */
export function prefToAlert(pref: EmailPref, base: EmailAlert): EmailAlert {
  const itemType: EmailAlert["item_type"] =
    pref.sections.length === 1 ? pref.sections[0] : "digest";
  const hasCe = pref.sections.includes("corporate_events");

  const filters: EmailAlertFilters = {
    ...(base.filters ?? {}),
    name: pref.name,
    scope: pref.scope,
    list_id: pref.scope === "list" ? pref.listId : null,
    countries: pref.countries,
    primary_sectors: pref.primarySectors,
    deal_types: hasCe ? pref.dealTypes : [],
    funding_stages: hasCe ? pref.fundingStages : [],
  };
  if (pref.minEmployees > 0) {
    filters.min_employees = pref.minEmployees;
  } else {
    delete filters.min_employees;
  }
  // All buckets selected is the same as no filter, so it is not stored.
  if (
    pref.employeeBuckets.length > 0 &&
    pref.employeeBuckets.length < EMPLOYEE_BUCKET_OPTIONS.length
  ) {
    filters.employee_buckets = pref.employeeBuckets;
  } else {
    delete filters.employee_buckets;
  }
  if (itemType === "digest") {
    filters.sections = pref.sections;
  } else {
    delete filters.sections;
  }

  return {
    ...base,
    item_type: itemType,
    is_active: pref.isActive,
    email_frequency: pref.frequency,
    day_of_week: pref.frequency === "weekly" ? pref.dayOfWeek : null,
    timezone: pref.timezone,
    send_time_local: pref.frequency === "as_added" ? null : pref.sendTime,
    filters,
  };
}

export function newEmailPref(defaults: {
  sendTime: string;
  timezone: string;
}): EmailPref {
  return {
    id: 0,
    name: "",
    isActive: true,
    sections: EMAIL_SECTION_OPTIONS.map((o) => o.value),
    scope: "all",
    listId: null,
    countries: [],
    primarySectors: [],
    minEmployees: 0,
    employeeBuckets: [],
    dealTypes: [],
    fundingStages: [],
    frequency: "daily",
    dayOfWeek: null,
    timezone: defaults.timezone,
    sendTime: defaults.sendTime,
    hasLegacyEntityFilters: false,
  };
}

function joinNames(names: string[]): string {
  return names.length <= 2
    ? names.join(" and ")
    : `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
}

export interface FilterSummaryContext {
  listLabel?: string;
  countryNames: string[];
  sectorNames: string[];
}

/** "Companies I follow · UK and Germany · all sectors · Acquisition, Sale" */
export function summariseFilters(
  pref: EmailPref,
  ctx: FilterSummaryContext
): string {
  const scope =
    pref.scope === "list"
      ? `List: ${ctx.listLabel ?? "none selected"}`
      : (EMAIL_SCOPE_OPTIONS.find((o) => o.value === pref.scope)?.label ??
        "All companies");
  const parts = [
    scope,
    ctx.countryNames.length ? joinNames(ctx.countryNames) : "all countries",
    ctx.sectorNames.length ? joinNames(ctx.sectorNames) : "all sectors",
  ];
  if (pref.minEmployees > 0) {
    parts.push(`Company size: ${pref.minEmployees.toLocaleString("en-GB")}+ employees`);
  }
  if (pref.employeeBuckets.length > 0 && pref.employeeBuckets.length < EMPLOYEE_BUCKET_OPTIONS.length) {
    parts.push(`Company size: ${pref.employeeBuckets.join(", ")} employees`);
  }
  if (pref.sections.includes("corporate_events")) {
    if (pref.dealTypes.length) parts.push(joinNames(pref.dealTypes));
    if (pref.fundingStages.length) parts.push(joinNames(pref.fundingStages));
  }
  return parts.join(" · ");
}

export function describeSchedule(pref: EmailPref): {
  when: string;
  tz: string;
} {
  const tz = pref.timezone;
  if (pref.frequency === "as_added") return { when: "As they are added", tz: "" };
  const time = pref.sendTime ?? "";
  if (pref.frequency === "weekly") {
    const day = pref.dayOfWeek
      ? pref.dayOfWeek.charAt(0).toUpperCase() + pref.dayOfWeek.slice(1)
      : "";
    return { when: `${day}s, ${time}`, tz };
  }
  return { when: `Daily, ${time}`, tz };
}
