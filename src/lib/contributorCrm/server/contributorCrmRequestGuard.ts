import { NextResponse } from "next/server";
import { CONTRIBUTOR_COMPANY_HEADER } from "@/lib/contributorCrm/linkToken";

type HeaderSource = { headers: { get(name: string): string | null } };

/**
 * Company of the visitor's signed link. The middleware verifies the
 * `contributor_session` cookie and is the only thing that sets this header (it
 * always drops a client-sent copy first), so it can be trusted here. Null when
 * there is no valid link session, including when CONTRIBUTOR_LINK_SECRET is not set.
 */
export function getContributorSessionCompany(request: HeaderSource): number | null {
  const raw = request.headers.get(CONTRIBUTOR_COMPANY_HEADER);
  if (!raw || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Blocks contributor APIs unless the request carries a valid signed-link session.
 * (A Referer/Origin check is not authentication: any client can send one.)
 */
export function rejectUnlessContributorCrmPage(request: HeaderSource): NextResponse | null {
  if (getContributorSessionCompany(request) !== null) return null;

  return NextResponse.json(
    { error: "This link has expired or is not valid. Please use the link in your email." },
    { status: 403 }
  );
}
