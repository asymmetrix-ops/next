"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ListAlertSettings } from "./types";

type Props = {
  listName: string;
  settings: ListAlertSettings;
  /** Called with just the toggled key; the parent persists it. */
  onChange: (patch: Partial<ListAlertSettings>) => void;
};

const ROWS: { key: keyof ListAlertSettings; title: string; help: string }[] = [
  { key: "newEntity", title: "New entity added", help: "A company now matches the list filters. We name the field that changed." },
  { key: "news", title: "News", help: "An article mentions or focuses on a list entity." },
  { key: "insights", title: "Insights & Analysis", help: "A new report about a list entity." },
  { key: "events", title: "Corporate Events", help: "A new event involving a list entity." },
];

export function ListAlertsPopover({ listName, settings, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const set = (key: keyof ListAlertSettings, value: boolean) => {
    onChange({ [key]: value });
  };

  const activeCount = ROWS.filter((r) => settings[r.key]).length;

  return (
    <div ref={wrapRef} style={{ position: "relative", display: "inline-flex" }}>
      <button type="button" className="abtn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        Alerts · {activeCount} of {ROWS.length}
      </button>
      <div className={`pop${open ? " open" : ""}`} role="dialog" aria-label="List alerts">
        <header>
          <h4>Alerts for this list</h4>
          <p>Get notified when something new involves an entity in {listName}.</p>
        </header>
        <div className="row">
          <div>
            <b>Notify me</b>
            <small>Master switch: turn off to stop every alert for this list.</small>
          </div>
          <label className="tg">
            <input type="checkbox" checked={settings.notify} onChange={(e) => onChange({ notify: e.target.checked })} />
            <span />
          </label>
        </div>
        {ROWS.map((r) => (
          <div className="row" key={r.key}>
            <div>
              <b>{r.title}</b>
              <small>{r.help}</small>
            </div>
            <label className="tg">
              <input type="checkbox" checked={settings[r.key]} onChange={(e) => set(r.key, e.target.checked)} />
              <span />
            </label>
          </div>
        ))}
        <div className="gh">Deliver to</div>
        <div className="ch2">
          <label className="ck">
            <input type="checkbox" checked={settings.inApp} onChange={(e) => set("inApp", e.target.checked)} />
            In-app
          </label>
          <label className="ck">
            <input type="checkbox" checked={settings.dailyDigest} onChange={(e) => set("dailyDigest", e.target.checked)} />
            Daily digest
          </label>
        </div>
        <footer>
          <span style={{ color: "var(--lp-muted)" }}>Applies to this list only</span>
        </footer>
      </div>
    </div>
  );
}
