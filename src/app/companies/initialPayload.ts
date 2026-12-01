import { DEFAULT_VISIBLE_COMPANY_COLUMN_KEYS } from "@/components/companies/companiesColumnCategories";
import { getApiColumnsForSelectedKeys } from "@/components/companies/companiesApiColumns";
import type {
  CompaniesCountsResponse,
  CompaniesResultPayload,
} from "./actions";

export interface CompaniesInitialPayload {
  list: CompaniesResultPayload | null;
  counts: Omit<CompaniesCountsResponse, never> | null;
}

/** API `columns[]` used by the server-started first request (default columns). */
export const INITIAL_API_COLUMNS = getApiColumnsForSelectedKeys(
  DEFAULT_VISIBLE_COMPANY_COLUMN_KEYS
);
export const INITIAL_API_COLUMNS_SIG = INITIAL_API_COLUMNS.slice()
  .sort()
  .join("\0");
