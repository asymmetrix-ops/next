import { authService } from "@/lib/auth";
import type { EmailAlert } from "@/types/emailAlerts";

/**
 * Platform notifications email: one row per user in the email service (Turso), item_type
 * "platform_notifications". It is created, switched off, the first time the user makes a list;
 * from then on the user only edits it (Settings → Notifications). One email, grouped by list.
 */
export const PLATFORM_DIGEST_ITEM_TYPE = "platform_notifications";

export type PlatformDigestFrequency = "daily" | "weekly";

export type PlatformDigest = {
  id: number;
  active: boolean;
  frequency: PlatformDigestFrequency;
  dayOfWeek: string;
  /** HH:MM, local to `timezone`. */
  sendTime: string;
  timezone: string;
};

export type PlatformDigestPatch = Partial<Omit<PlatformDigest, "id">>;

const DEFAULTS = { frequency: "daily" as const, dayOfWeek: "monday", sendTime: "08:00" };

function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/London";
  } catch {
    return "Europe/London";
  }
}

async function route<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = authService.getToken();
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "x-asym-token": token } : {}),
    },
    credentials: "include",
  });
  if (!res.ok) throw new Error(`Email alerts request failed: ${res.status}`);
  return (await res.json()) as T;
}

type RawRow = Omit<Partial<EmailAlert>, "is_active"> & { is_active?: unknown };

function toDigest(raw: RawRow): PlatformDigest {
  const active = raw.is_active === true || raw.is_active === 1 || raw.is_active === "1" || raw.is_active === "true";
  return {
    id: Number(raw.id),
    active,
    frequency: raw.email_frequency === "weekly" ? "weekly" : "daily",
    dayOfWeek: raw.day_of_week || DEFAULTS.dayOfWeek,
    sendTime: raw.send_time_local || DEFAULTS.sendTime,
    timezone: raw.timezone || browserTimezone(),
  };
}

/** The user's platform email setting, or null if it was never created. */
export async function fetchPlatformDigest(): Promise<PlatformDigest | null> {
  const rows = await route<RawRow[]>(`/api/email-alerts?item_type=${PLATFORM_DIGEST_ITEM_TYPE}`);
  const row = Array.isArray(rows) ? rows.find((r) => r.item_type === PLATFORM_DIGEST_ITEM_TYPE) : undefined;
  return row ? toDigest(row) : null;
}

/** Creates the row (switched off) if the user has none. Safe to call any number of times. */
export async function ensurePlatformDigest(): Promise<PlatformDigest> {
  const existing = await fetchPlatformDigest();
  if (existing) return existing;
  const row = await route<RawRow>("/api/email-alerts", {
    method: "POST",
    body: JSON.stringify({
      item_type: PLATFORM_DIGEST_ITEM_TYPE,
      email_frequency: DEFAULTS.frequency,
      send_time_local: DEFAULTS.sendTime,
      timezone: browserTimezone(),
      content_type: "digest",
      is_active: false,
    }),
  });
  return toDigest(row);
}

/** For list creation: never blocks or fails the caller. */
export function ensurePlatformDigestQuietly(): void {
  ensurePlatformDigest().catch(() => undefined);
}

/**
 * Saves the user's changes. Turning the email on also re-sends the schedule so the next run is
 * calculated from now (otherwise a row created long ago would fire on the next tick).
 */
export async function savePlatformDigest(current: PlatformDigest | null, patch: PlatformDigestPatch): Promise<PlatformDigest> {
  const base = current ?? (await ensurePlatformDigest());
  const next = { ...base, ...patch };
  const body: Record<string, unknown> = {};
  if (patch.active !== undefined) body.is_active = next.active;
  const timingChanged =
    patch.frequency !== undefined || patch.dayOfWeek !== undefined || patch.sendTime !== undefined || patch.timezone !== undefined;
  if (timingChanged || patch.active === true) {
    body.email_frequency = next.frequency;
    body.send_time_local = next.sendTime;
    body.timezone = next.timezone;
    if (next.frequency === "weekly") body.day_of_week = next.dayOfWeek;
  }
  const row = await route<RawRow>(`/api/email-alerts/${base.id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  return toDigest(row);
}
