import type { LeadershipChangeDetail } from "@/types/corporateEvents";

export const LEADERSHIP_CHANGE_DEAL_TYPE = "Leadership change";

/** The backend spells the deal type "Leadership change"; compare case-insensitively. */
export function isLeadershipDealType(dealType: unknown): boolean {
  return (
    String(dealType ?? "")
      .trim()
      .toLowerCase() === LEADERSHIP_CHANGE_DEAL_TYPE.toLowerCase()
  );
}

/** Sub-types where a company is joined / left (matches the backend enum). */
export function leadershipSubTypeShows(subType: string | null | undefined): {
  joined: boolean;
  left: boolean;
} {
  switch (subType) {
    case "Appointment":
    case "Board appointment":
      return { joined: true, left: false };
    case "Departure":
    case "Board departure":
      return { joined: false, left: true };
    default:
      return { joined: true, left: true };
  }
}

/**
 * Development-only sample, opened with `?leadershipMock=1`, so the profile can
 * be reviewed before `corporate_event_v2` returns `leadership_change`.
 */
export function buildMockLeadershipChange(): LeadershipChangeDetail {
  return {
    sub_type: "Move",
    status: "Announced",
    announcement_date: "2026-12-01",
    effective_date: "2026-12-15",
    is_interim: true,
    role_joined: "Chief Executive Officer",
    role_left: "Chief Financial Officer",
    description:
      "Jane Doe has been appointed interim Chief Executive Officer of Acme Data, effective 15 December 2026. She joins from Globex Analytics, where she served as Chief Financial Officer since 2021.",
    individual_id: 1,
    person_name: "Jane Doe",
    individual_last_roles: [
      {
        role: "Chief Financial Officer",
        company_id: 2,
        company_name: "Globex Analytics",
        start_date: "2021-03-01",
        end_date: "2026-12-15",
      },
      {
        role: "VP Finance",
        company_id: 3,
        company_name: "Initech Data",
        start_date: "2017-06-01",
        end_date: "2021-02-28",
      },
      {
        role: "Finance Director",
        company_id: 4,
        company_name: "Hooli Insights",
        start_date: "2013-01-01",
        end_date: "2017-05-31",
      },
    ],
    company_joined: {
      id: 1,
      name: "Acme Data",
      hq_iso2: "GB",
      sector: "Market Data",
      sector_id: 1,
      ownership: "Private Equity",
      is_data_analytics: true,
    },
    company_left: {
      id: 2,
      name: "Globex Analytics",
      hq_iso2: "US",
      sector: "Analytics",
      sector_id: 2,
      ownership: "Public",
      is_data_analytics: true,
    },
  };
}
