import CompaniesPageClient from "./CompaniesPageClient";
import { fetchCompaniesServer, fetchCompaniesCountsServer } from "./actions";
import { INITIAL_API_COLUMNS, type CompaniesInitialPayload } from "./initialPayload";

export const dynamic = "force-dynamic";

const DEFAULT_FILTERS = {
  filters_sql: null,
  has_financial_filters: false,
  has_year_filter: false,
  query: null,
  columns: INITIAL_API_COLUMNS,
};

export default function CompaniesPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  // Start the first request during server render (not awaited) so it is in
  // flight before any client JS loads; the result streams to the client.
  // Skipped when the URL carries filters — the client builds those itself.
  const hasUrlParams = Object.keys(searchParams ?? {}).length > 0;
  const initialPayload: Promise<CompaniesInitialPayload | null> | null =
    hasUrlParams
      ? null
      : Promise.all([
          fetchCompaniesServer(1, DEFAULT_FILTERS),
          fetchCompaniesCountsServer(DEFAULT_FILTERS),
        ])
          .then(([list, counts]) => ({
            list: list?.result1 ?? null,
            counts: counts ?? null,
          }))
          .catch(() => null);

  return <CompaniesPageClient initialPayload={initialPayload} />;
}
