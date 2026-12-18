import { NextResponse } from "next/server";
import {
  clearContributorServiceToken,
  getContributorServiceToken,
} from "@/lib/contributorCrm/server/serviceAuth";

const XANO_ORIGIN = "https://xdil-abvj-o7rq.e2.xano.io";

/**
 * The contributor page is public, so everything it reads from Xano goes through
 * this proxy with an API Application token (scope `dcp.service`). That token can
 * only call the `svc/dcp/*` copies, and this proxy only forwards the exact
 * requests listed below, rewritten to those copies:
 *
 *   /api:<group>/<name>  ->  /api:<group>/svc/dcp/<name>
 *
 * `company: true` means the request must be about the company of the visitor's
 * signed link (`new_company_id` in the query or path, `company_id` /
 * `new_company_id` in a JSON body). Any other company id is refused. The rest
 * are shared lookup lists that carry no company data.
 */
type Rule = {
  method: "GET" | "POST";
  group: string;
  /** Path after `/api:<group>`, matched in full. */
  path: RegExp;
  /** Rewritten path (after the group). Defaults to `/svc/dcp` + original path. */
  rewrite?: (path: string) => string;
  company: boolean;
  /** Extra check on the query for rules that are not company-bound. */
  extra?: (url: URL) => boolean;
};

const svc = (path: string) => `/svc/dcp${path}`;

const NOT_ALLOWED = "This contributor API is not allowed through service auth.";

/** `company_ids` must be a JSON array of at most `max` positive ints. */
function companyIdsOk(url: URL, max: number): boolean {
  const raw = url.searchParams.get("company_ids");
  if (!raw) return false;
  try {
    const ids = JSON.parse(raw) as unknown;
    return (
      Array.isArray(ids) &&
      ids.length > 0 &&
      ids.length <= max &&
      ids.every((n) => Number.isInteger(n) && (n as number) > 0)
    );
  } catch {
    return false;
  }
}

const RULES: Rule[] = [
  // ---- company-bound (Companies group) ----
  { method: "GET", group: "GYQcK4au", path: /^\/Get_new_company\/\d+$/, company: true },
  { method: "GET", group: "GYQcK4au", path: /^\/company_financial_metrics$/, company: true },
  {
    method: "POST",
    group: "GYQcK4au",
    path: /^\/company_financial_metrics$/,
    rewrite: () => "/svc/company_financial_metrics",
    company: true,
  },
  { method: "GET", group: "GYQcK4au", path: /^\/company_financials_card$/, company: true },
  { method: "GET", group: "GYQcK4au", path: /^\/get_company_transaction_status$/, company: true },
  { method: "GET", group: "GYQcK4au", path: /^\/get_company_linkedin\/\d+$/, company: true },
  { method: "GET", group: "GYQcK4au", path: /^\/company_users_use_cases$/, company: true },
  { method: "GET", group: "GYQcK4au", path: /^\/company_products_services$/, company: true },
  { method: "GET", group: "GYQcK4au", path: /^\/company_investors$/, company: true },
  { method: "GET", group: "GYQcK4au", path: /^\/get_company_competitors$/, company: true },
  { method: "GET", group: "GYQcK4au", path: /^\/companies_articles$/, company: true },
  { method: "GET", group: "GYQcK4au", path: /^\/get_company_corporate_events\/\d+$/, company: true },
  { method: "GET", group: "GYQcK4au", path: /^\/company_ai_risks_v2$/, company: true },
  { method: "GET", group: "GYQcK4au", path: /^\/get_time_since_last_investment$/, company: true },
  // contributor metrics (Financial Metrics group)
  { method: "GET", group: "bSPJOS6A", path: /^\/metrics\/by_company$/, company: true },
  { method: "GET", group: "bSPJOS6A", path: /^\/years$/, company: false },

  // ---- not company-bound ----
  // table rows of other companies (competitors, investors, portfolio): ids only, capped
  {
    method: "GET",
    group: "GYQcK4au",
    path: /^\/get_company_table_data$/,
    company: false,
    extra: (u) => companyIdsOk(u, 100),
  },
  {
    method: "GET",
    group: "Xpykjv0R",
    path: /^\/get_individual$/,
    company: false,
    extra: (u) => /^\d+$/.test(u.searchParams.get("individual_id") ?? ""),
  },
  // shared lookup lists
  { method: "GET", group: "5YnK3rYr", path: /^\/mean$/, company: false },
  { method: "GET", group: "8Bv5PK4I", path: /^\/get_currency$/, company: false },
  { method: "GET", group: "8KyIulob", path: /^\/Get_Ownership_Types$/, company: false },
  { method: "GET", group: "8KyIulob", path: /^\/counterparty_advisor_roles$/, company: false },
  { method: "GET", group: "8KyIulob", path: /^\/locations$/, company: false },
  { method: "GET", group: "8KyIulob", path: /^\/all__primary_sector$/, company: false },
  { method: "GET", group: "8KyIulob", path: /^\/fetch_all_secondary_sectors$/, company: false },
];

export type ContributorXanoProxyRequest = {
  url?: unknown;
  method?: unknown;
  body?: unknown;
  contentType?: unknown;
};

type Resolved =
  | { ok: true; target: string }
  | { ok: false; status: number; error: string };

const DENIED: Resolved = { ok: false, status: 403, error: NOT_ALLOWED };

function companyIdsInRequest(
  url: URL,
  path: string,
  body: string | undefined
): number[] {
  const ids: number[] = [];
  const fromPath = path.match(/\/(\d+)$/);
  if (fromPath) ids.push(Number(fromPath[1]));
  for (const key of ["new_company_id", "company_id"]) {
    for (const v of url.searchParams.getAll(key)) ids.push(Number(v));
  }
  if (body) {
    try {
      const parsed = JSON.parse(body) as Record<string, unknown>;
      for (const key of ["new_company_id", "company_id"]) {
        if (parsed[key] != null) ids.push(Number(parsed[key]));
      }
    } catch {
      ids.push(Number.NaN);
    }
  }
  return ids;
}

/** Decides whether a request may be forwarded and to which `svc/dcp` URL. */
export function resolveContributorXanoRequest(
  url: URL,
  method: string,
  body: string | undefined,
  sessionCompanyId: number
): Resolved {
  if (url.origin !== XANO_ORIGIN) return DENIED;
  const match = url.pathname.match(/^\/api:([A-Za-z0-9_]+)(\/.*)$/);
  if (!match) return DENIED;
  const [, group, path] = match;
  if (path.includes("..") || path.includes("//")) return DENIED;

  const rule = RULES.find(
    (r) => r.method === method && r.group === group && r.path.test(path)
  );
  if (!rule) return DENIED;
  if (rule.extra && !rule.extra(url)) return DENIED;

  if (rule.company) {
    const ids = companyIdsInRequest(url, path, body);
    // the request has to name the visitor's company, and only that one
    if (
      ids.length === 0 ||
      !ids.every((id) => Number.isInteger(id) && id === sessionCompanyId)
    ) {
      return {
        ok: false,
        status: 403,
        error: "This link does not give access to that company.",
      };
    }
  }

  const rewritten = rule.rewrite ? rule.rewrite(path) : svc(path);
  return {
    ok: true,
    target: `${XANO_ORIGIN}/api:${group}${rewritten}${url.search}`,
  };
}

async function authorizedXanoFetch(
  url: string,
  init: RequestInit,
  forceRefresh = false
): Promise<Response> {
  const token = await getContributorServiceToken(forceRefresh);
  return fetch(url, {
    ...init,
    headers: {
      ...(init.headers as Record<string, string> | undefined),
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });
}

export async function proxyContributorXanoRequest(
  payload: ContributorXanoProxyRequest,
  sessionCompanyId: number
): Promise<NextResponse> {
  const rawUrl = typeof payload.url === "string" ? payload.url.trim() : "";
  const method = String(payload.method || "GET").toUpperCase();
  const contentType =
    typeof payload.contentType === "string" && payload.contentType.trim()
      ? payload.contentType.trim()
      : "application/json";
  const body =
    typeof payload.body === "string"
      ? payload.body
      : payload.body == null
        ? undefined
        : JSON.stringify(payload.body);

  if (!rawUrl) {
    return NextResponse.json({ error: "url is required." }, { status: 400 });
  }

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid url." }, { status: 400 });
  }

  if (method !== "GET" && method !== "POST") {
    return NextResponse.json({ error: NOT_ALLOWED }, { status: 403 });
  }
  if (method === "GET" && body) {
    return NextResponse.json(
      { error: "GET requests cannot include a body." },
      { status: 400 }
    );
  }

  const resolved = resolveContributorXanoRequest(
    url,
    method,
    body,
    sessionCompanyId
  );
  if (!resolved.ok) {
    return NextResponse.json(
      { error: resolved.error },
      { status: resolved.status }
    );
  }

  const init: RequestInit = {
    method,
    headers: {
      Accept: "application/json",
      ...(method === "GET" ? {} : { "Content-Type": contentType }),
    },
    ...(body && method !== "GET" ? { body } : {}),
  };

  let upstream = await authorizedXanoFetch(resolved.target, init);
  if (upstream.status === 401) {
    clearContributorServiceToken();
    upstream = await authorizedXanoFetch(resolved.target, init, true);
  }

  const text = await upstream.text().catch(() => "");
  return new NextResponse(text, {
    status: upstream.status,
    headers: {
      "content-type":
        upstream.headers.get("content-type") || "application/json",
    },
  });
}
