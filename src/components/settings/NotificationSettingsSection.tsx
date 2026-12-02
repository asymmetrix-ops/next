"use client";

import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import {
  eventTypeLabel,
  fetchNotificationSettings,
  saveNotificationSettings,
  type NotificationSettings,
} from "@/lib/platformNotifications";
import {
  fetchPlatformDigest,
  savePlatformDigest,
  type PlatformDigest,
  type PlatformDigestPatch,
} from "@/lib/platformEmailDigest";

/** Event types the platform emits (the bell lists these; anything muted is added too). */
const KNOWN_TYPES = ["followed_company_update", "followed_investor_update", "smart_list_companies_added"];

const HELP: Record<string, string> = {
  followed_company_update: "News, insights, corporate events and Deal Radar changes on companies you follow.",
  followed_investor_update: "New portfolio companies and events for investors you follow.",
  smart_list_companies_added: "New companies matching the filters of your lists.",
};

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? "bg-blue-600" : "bg-gray-300"}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}

const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

function EmailSummaryRow() {
  const [digest, setDigest] = useState<PlatformDigest | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchPlatformDigest()
      .then((d) => alive && setDigest(d))
      .catch(() => undefined)
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
  }, []);

  const save = (patch: PlatformDigestPatch) => {
    const previous = digest;
    if (digest) setDigest({ ...digest, ...patch });
    setSaving(true);
    savePlatformDigest(previous, patch)
      .then(setDigest)
      .catch(() => {
        setDigest(previous);
        toast.error("Could not save email settings");
      })
      .finally(() => setSaving(false));
  };

  const on = digest?.active === true;
  const field = "rounded-md border border-gray-300 bg-white px-2 py-1 text-xs text-gray-900";

  return (
    <div className="px-6 py-3.5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-gray-900">Email summary</div>
          <div className="text-xs text-gray-500 mt-0.5">
            One email with what you have not seen in the bell, grouped by list. Each list can be left out in its alert settings.
          </div>
        </div>
        <Toggle checked={on} label="Email summary" onChange={(v) => !saving && loaded && save({ active: v })} />
      </div>
      {on && digest && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            aria-label="Email frequency"
            className={field}
            value={digest.frequency}
            onChange={(e) => save({ frequency: e.target.value === "weekly" ? "weekly" : "daily" })}
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
          {digest.frequency === "weekly" && (
            <select
              aria-label="Day of the week"
              className={field}
              value={digest.dayOfWeek}
              onChange={(e) => save({ dayOfWeek: e.target.value })}
            >
              {WEEKDAYS.map((d) => (
                <option key={d} value={d}>
                  {d.charAt(0).toUpperCase() + d.slice(1)}
                </option>
              ))}
            </select>
          )}
          <input
            aria-label="Send time"
            type="time"
            className={field}
            value={digest.sendTime}
            onChange={(e) => e.target.value && save({ sendTime: e.target.value })}
          />
          <span className="text-xs text-gray-500">{digest.timezone}</span>
        </div>
      )}
    </div>
  );
}

export function NotificationSettingsSection() {
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    fetchNotificationSettings(ac.signal)
      .then((s) => !ac.signal.aborted && setSettings(s))
      .catch(() => !ac.signal.aborted && setFailed(true));
    return () => ac.abort();
  }, []);

  const persist = (patch: Partial<{ mutedEvents: string[] }>) => {
    if (!settings) return;
    const previous = settings;
    setSettings({ ...settings, ...patch });
    saveNotificationSettings(patch)
      .then(setSettings)
      .catch(() => {
        setSettings(previous);
        toast.error("Could not save notification settings");
      });
  };

  const types = settings ? Array.from(new Set([...KNOWN_TYPES, ...settings.mutedEvents])) : KNOWN_TYPES;

  return (
    <div id="notifications" className="bg-white rounded-lg border border-gray-200 overflow-hidden mb-6">
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="text-[15px] font-bold text-gray-900">Notifications</h2>
        <p className="text-xs text-gray-500 mt-0.5">Choose what appears in the bell.</p>
      </div>
      {failed ? (
        <p className="px-6 py-4 text-sm text-gray-500">Could not load notification settings.</p>
      ) : !settings ? (
        <p className="px-6 py-4 text-sm text-gray-500">Loading…</p>
      ) : (
        <div className="divide-y divide-gray-100">
          {types.map((t) => {
            const on = !settings.mutedEvents.includes(t);
            return (
              <div key={t} className="flex items-center justify-between gap-4 px-6 py-3.5">
                <div>
                  <div className="text-sm font-semibold text-gray-900">{eventTypeLabel(t)}</div>
                  {HELP[t] && <div className="text-xs text-gray-500 mt-0.5">{HELP[t]}</div>}
                </div>
                <Toggle
                  checked={on}
                  label={eventTypeLabel(t)}
                  onChange={(v) =>
                    persist({ mutedEvents: v ? settings.mutedEvents.filter((x) => x !== t) : [...settings.mutedEvents, t] })
                  }
                />
              </div>
            );
          })}
          <EmailSummaryRow />
        </div>
      )}
    </div>
  );
}
