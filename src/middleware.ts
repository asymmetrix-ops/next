import { NextRequest, NextResponse } from "next/server";
import { decodeJwt } from "jose";
import {
  CONTRIBUTOR_COMPANY_HEADER,
  CONTRIBUTOR_SESSION_COOKIE,
  verifyContributorToken,
} from "@/lib/contributorCrm/linkToken";

/**
 * Contributor links carry a signed token (`?t=`) bound to one company. The
 * token is moved into an httpOnly cookie, and from then on the visitor can only
 * open that company's page and call contributor APIs for it, so editing the
 * id in the URL does not give access to another company.
 *
 * Enforcement turns on once CONTRIBUTOR_LINK_SECRET is set (same value as in the CMS).
 */
const COMPANY_PAGE = /^\/contributor-crm\/(\d+)\/?$/;
const ACCESS_ERROR = "/contributor-crm/link-expired";

/** Link-expired page for a company, so the visitor can ask for a new link. */
function accessErrorUrl(request: NextRequest, companyId: number): URL {
  const url = new URL(ACCESS_ERROR, request.url);
  url.searchParams.set("c", String(companyId));
  return url;
}

/**
 * The whole platform sits behind the auth token. The token is mirrored into the
 * `asymmetrix_auth_token` cookie at sign-in, so without it we send the visitor to
 * /login before any page renders. Only the pages below stay open.
 */
const AUTH_COOKIE = "asymmetrix_auth_token";
const PUBLIC_EXACT = new Set([
  "/",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/confirm-device",
  "/access-denied",
  "/trial-expired",
  "/robots.txt",
  "/sitemap.xml",
  "/llms.txt",
]);
const PUBLIC_PREFIXES = [
  "/about-us",
  "/contact-us",
  "/press-releases",
  "/privacy-policy",
  "/terms-and-conditions",
  "/auth/", // SSO callbacks
  "/mcp-guest", // own request/OTP flow
  "/contributor-crm", // own signed-link protection below
  "/events/london-2026",
  "/events/new-york-2027",
  "/landing-test-version1",
  "/api/", // route handlers check their own auth
  "/_next/",
  "/icons/",
  "/images/",
  "/client_logos/",
];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT.has(pathname)) return true;
  if (/\.[a-zA-Z0-9]+$/.test(pathname)) return true; // static files
  return PUBLIC_PREFIXES.some(
    (p) => pathname === p.replace(/\/$/, "") || pathname.startsWith(p.endsWith("/") ? p : `${p}/`)
  );
}

function hasLiveToken(raw: string | undefined): boolean {
  if (!raw) return false;
  const token = decodeURIComponent(raw).trim();
  if (!token || token === "undefined" || token === "null") return false;
  try {
    const { exp } = decodeJwt(token);
    if (typeof exp === "number" && exp * 1000 < Date.now()) return false;
  } catch {
    // Not a readable JWT: presence is enough, the API still validates it.
  }
  return true;
}

export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  if (
    !pathname.startsWith("/contributor-crm") &&
    !isPublicPath(pathname) &&
    !hasLiveToken(request.cookies.get(AUTH_COOKIE)?.value)
  ) {
    const login = new URL("/login", request.url);
    login.searchParams.set("redirect", pathname + request.nextUrl.search);
    return NextResponse.redirect(login);
  }

  const secret = process.env.CONTRIBUTOR_LINK_SECRET;
  if (!secret) {
    // No link secret: no session can exist, so a client-sent company header must never pass through.
    if (pathname.startsWith("/contributor-crm/api/")) {
      const headers = new Headers(request.headers);
      headers.delete(CONTRIBUTOR_COMPANY_HEADER);
      return NextResponse.next({ request: { headers } });
    }
    return NextResponse.next();
  }

  const session = await verifyContributorToken(
    request.cookies.get(CONTRIBUTOR_SESSION_COOKIE)?.value,
    secret
  );

  // APIs: calls coming from a company page need that company's session.
  // (Staff tools under /admin and team pages keep their own access.)
  if (pathname.startsWith("/contributor-crm/api/")) {
    const headers = new Headers(request.headers);
    headers.delete(CONTRIBUTOR_COMPANY_HEADER);
    const referer = request.headers.get("referer") ?? "";
    const fromCompanyPage = /\/contributor-crm\/\d+/.test(referer);
    if (session) headers.set(CONTRIBUTOR_COMPANY_HEADER, String(session.companyId));
    else if (fromCompanyPage) {
      return NextResponse.json(
        { error: "This link has expired. Please use the link in your email." },
        { status: 403 }
      );
    }
    return NextResponse.next({ request: { headers } });
  }

  const match = pathname.match(COMPANY_PAGE);
  if (!match) return NextResponse.next();
  const pageCompanyId = Number(match[1]);

  const linkToken = searchParams.get("t");
  if (linkToken) {
    const fromLink = await verifyContributorToken(linkToken, secret);
    if (!fromLink || fromLink.companyId !== pageCompanyId) {
      return NextResponse.redirect(accessErrorUrl(request, pageCompanyId));
    }
    const clean = request.nextUrl.clone();
    clean.searchParams.delete("t");
    const response = NextResponse.redirect(clean);
    response.cookies.set(CONTRIBUTOR_SESSION_COOKIE, linkToken, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/contributor-crm",
      expires: new Date(fromLink.expiresAt * 1000),
    });
    return response;
  }

  if (!session) {
    return NextResponse.redirect(accessErrorUrl(request, pageCompanyId));
  }

  // Blocked from navigating to another company: send them back to their own.
  if (session.companyId !== pageCompanyId) {
    const own = request.nextUrl.clone();
    own.pathname = `/contributor-crm/${session.companyId}`;
    return NextResponse.redirect(own);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
