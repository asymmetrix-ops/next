const AUTH_LOGIN_URL =
  "https://xdil-abvj-o7rq.e2.xano.io/api:vnXelut6/hades/service_login_v2";

let cachedToken: string | null = null;
let cachedTokenExpiryMs: number | null = null;

function getTokenExpiryMs(token: string): number | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(
      Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString(
        "utf8"
      )
    ) as { exp?: unknown };
    if (typeof payload?.exp !== "number") return null;
    return payload.exp * 1000;
  } catch {
    return null;
  }
}

function isCachedTokenValid(): boolean {
  if (!cachedToken) return false;
  if (cachedTokenExpiryMs == null) return true;
  return Date.now() < cachedTokenExpiryMs - 30_000;
}

export function clearContributorServiceToken(): void {
  cachedToken = null;
  cachedTokenExpiryMs = null;
}

export async function getContributorServiceToken(
  forceRefresh = false
): Promise<string> {
  if (!forceRefresh && cachedToken && isCachedTokenValid()) {
    return cachedToken;
  }

  const clientId = process.env.CLIENT_ID?.trim();
  const clientSecret = process.env.CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error(
      "Contributor service credentials are not configured. Set CLIENT_ID and CLIENT_SECRET."
    );
  }

  const res = await fetch(AUTH_LOGIN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret }),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `Service login failed (${res.status})`);
  }

  const data = (await res.json()) as {
    authToken?: string;
    token?: string;
    access_token?: string;
  };
  const token = data?.authToken || data?.token || data?.access_token;
  if (!token) {
    throw new Error("Invalid service login response: missing authToken");
  }

  cachedToken = token;
  cachedTokenExpiryMs = getTokenExpiryMs(token) ?? Date.now() + 3_600_000;
  return token;
}
