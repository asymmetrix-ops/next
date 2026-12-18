import { signContributorToken } from "@/lib/contributorCrm/linkToken";
import { getContributorServiceToken, clearContributorServiceToken } from "@/lib/contributorCrm/server/serviceAuth";

const CHECK_URL =
  "https://xdil-abvj-o7rq.e2.xano.io/api:tDNMS_i0/svc/dcp_link_request_check";
const FROM = "Asymmetrix Team <asymmetrix@asymmetrixintelligence.com>";
const PORTAL_BASE = (
  process.env.NEXT_PUBLIC_CONTRIBUTOR_PORTAL_BASE_URL ??
  "https://www.asymmetrixintelligence.com/contributor-crm"
).replace(/\/$/, "");
const DEFAULT_TTL_DAYS = 30;

// Best-effort limiter (per server instance). The address check below is the real gate:
// only people who were actually emailed about that company can ever get a message.
const WINDOW_MS = 60 * 60 * 1000;
const hits = new Map<string, number[]>();

export function rateLimited(key: string, max: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= max) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    Array.from(hits.entries()).forEach(([k, v]) => {
      if (!v.some((ts: number) => now - ts < WINDOW_MS)) hits.delete(k);
    });
  }
  return false;
}

export function isPlausibleEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(value);
}

async function isEligible(
  companyId: number,
  email: string
): Promise<{ eligible: boolean; companyName: string | null }> {
  const call = async (forceRefresh: boolean) =>
    fetch(CHECK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${await getContributorServiceToken(forceRefresh)}`,
      },
      body: JSON.stringify({ company_id: companyId, email }),
      cache: "no-store",
    });
  let res = await call(false);
  if (res.status === 401) {
    clearContributorServiceToken();
    res = await call(true);
  }
  if (!res.ok) throw new Error(`Eligibility check failed (${res.status})`);
  const data = (await res.json()) as { eligible?: boolean; company_name?: string | null };
  return { eligible: data.eligible === true, companyName: data.company_name ?? null };
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function sendLinkEmail(to: string, companyName: string | null, link: string, ttlDays: number) {
  const postmarkToken = process.env.POSTMARK_SERVER_TOKEN;
  if (!postmarkToken) throw new Error("POSTMARK_SERVER_TOKEN is not set.");
  const name = companyName ? escapeHtml(companyName) : "your company";
  const text =
    `Hello,\n\nYou asked for a new link to review ${companyName ?? "your company"}'s profile on Asymmetrix.\n\n` +
    `${link}\n\nThe link is personal and works for ${ttlDays} days. Please do not forward it.\n` +
    `If you did not ask for it, you can ignore this email.\n\nAsymmetrix Team`;
  const html =
    `<p>Hello,</p><p>You asked for a new link to review ${name}'s profile on Asymmetrix.</p>` +
    `<p><a href="${escapeHtml(link)}" style="background:#1a1a2e;color:#fff;text-decoration:none;padding:12px 24px;border-radius:4px;display:inline-block;">Open your profile</a></p>` +
    `<p style="color:#64748B;font-size:13px;">The link is personal and works for ${ttlDays} days. Please do not forward it. ` +
    `If you did not ask for it, you can ignore this email.</p><p>Asymmetrix Team</p>`;
  const res = await fetch("https://api.postmarkapp.com/email", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Postmark-Server-Token": postmarkToken,
    },
    body: JSON.stringify({
      From: FROM,
      To: to,
      Subject: "Your new Asymmetrix link",
      TextBody: text,
      HtmlBody: html,
      MessageStream: "outbound",
      Tag: "contributor_link_request",
      TrackLinks: "None",
    }),
  });
  if (!res.ok) throw new Error(`Postmark responded ${res.status}`);
}

/** Sends a fresh link if (and only if) the address was emailed about this company. */
export async function requestFreshLink(companyId: number, email: string): Promise<void> {
  const secret = process.env.CONTRIBUTOR_LINK_SECRET;
  if (!secret) throw new Error("CONTRIBUTOR_LINK_SECRET is not set.");
  const { eligible, companyName } = await isEligible(companyId, email);
  if (!eligible) return;
  const ttlDays = Number(process.env.CONTRIBUTOR_LINK_TTL_DAYS) || DEFAULT_TTL_DAYS;
  const token = await signContributorToken(secret, companyId, ttlDays);
  const link = `${PORTAL_BASE}/${companyId}?review=1&t=${encodeURIComponent(token)}`;
  await sendLinkEmail(email, companyName, link, ttlDays);
}
