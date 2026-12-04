"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { BellIcon } from "@heroicons/react/24/outline";
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  timeAgo,
  eventTypeLabel,
  type PlatformNotification,
} from "@/lib/platformNotifications";

const POLL_MS = 60_000;
const PAGE_SIZE = 20;

type Tab = "all" | "unread";

export function NotificationBell() {
  const router = useRouter();
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<PlatformNotification[]>([]);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pick, setPick] = useState<PlatformNotification | null>(null);
  const [pos, setPos] = useState<{ left: number; bottom: number } | null>(null);

  // ── unread counter: poll + refresh on focus ──
  const refreshCount = useCallback(() => {
    fetchUnreadCount().then(setUnread).catch(() => {});
  }, []);
  useEffect(() => {
    refreshCount();
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshCount();
    }, POLL_MS);
    const onFocus = () => refreshCount();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [refreshCount]);

  // ── list loading ──
  const load = useCallback(
    async (page: number, which: Tab, append: boolean) => {
      setLoading(true);
      setFailed(false);
      try {
        const res = await fetchNotifications({ page, perPage: PAGE_SIZE, unreadOnly: which === "unread" });
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setNextPage(res.nextPage);
        setUnread(res.unreadCount);
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    },
    []
  );
  useEffect(() => {
    if (open) void load(1, tab, false);
  }, [open, tab, load]);

  // ── popover position (the sidebar clips overflow, so the panel is portaled) ──
  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 380)), bottom: window.innerHeight - r.top + 8 });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || btnRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openItem = (n: PlatformNotification) => {
    if (!n.isRead) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      setUnread((c) => Math.max(0, c - 1));
      markNotificationRead(n.id).catch(refreshCount);
    }
    if (n.lists.length > 1) {
      setPick(n);
      return;
    }
    const href = n.lists.length === 1 ? `/my-portfolio?list=${n.lists[0].id}` : n.href;
    if (href) {
      setOpen(false);
      if (/^https?:\/\//i.test(href)) window.location.href = href;
      else router.push(href);
    }
  };

  const readAll = () => {
    setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
    setUnread(0);
    markAllNotificationsRead().catch(refreshCount);
  };

  const openList = (id: number) => {
    setPick(null);
    setOpen(false);
    router.push(`/my-portfolio?list=${id}`);
  };

  const visible = items;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        title="Notifications"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
          open ? "bg-blue-50 text-blue-600" : "text-gray-600 hover:bg-blue-50 hover:text-blue-600"
        }`}
      >
        <BellIcon className="h-[17px] w-[17px]" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Notifications"
            style={{ left: pos.left, bottom: pos.bottom }}
            className={`fixed z-[70] flex max-h-[min(520px,calc(100vh-24px))] w-[360px] max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl`}
          >
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
              <h3 className="text-[15px] font-bold text-gray-900">Notifications</h3>
              <button
                type="button"
                onClick={readAll}
                disabled={unread === 0}
                className="text-xs font-semibold text-blue-600 hover:underline disabled:cursor-default disabled:text-gray-400 disabled:no-underline"
              >
                Mark all as read
              </button>
            </div>
            <div className="flex gap-1 border-b border-gray-100 px-3 py-2" role="tablist">
              {(["all", "unread"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    tab === t ? "bg-blue-50 text-blue-700" : "text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  {t === "all" ? "All" : `Unread${unread > 0 ? ` · ${unread}` : ""}`}
                </button>
              ))}
            </div>
            {pick && (
              <div className="border-b border-gray-100 bg-blue-50/50 px-4 py-3">
                <p className="text-xs font-semibold text-gray-700">This update appears in several lists. Open:</p>
                <div className="mt-2 flex flex-col gap-1">
                  {pick.lists.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => openList(l.id)}
                      className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-left text-xs font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      {l.name}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => setPick(null)} className="mt-2 text-[11px] text-gray-500 hover:underline">
                  Cancel
                </button>
              </div>
            )}
            <div className="min-h-[96px] flex-1 overflow-y-auto">
              {visible.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-gray-500">
                  {loading ? "Loading…" : failed ? "Could not load notifications." : tab === "unread" ? "You're all caught up." : "No notifications yet."}
                </p>
              ) : (
                visible.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => openItem(n)}
                    className={`flex w-full gap-3 border-b border-gray-50 px-4 py-3 text-left transition-colors hover:bg-gray-50 ${
                      n.isRead ? "" : "bg-blue-50/40"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-blue-600"}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[13px] leading-snug text-gray-900 ${n.isRead ? "font-medium" : "font-bold"}`}>
                        {n.title}
                      </span>
                      {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-gray-500">{n.body}</span>}
                      <span className="mt-1 block text-[11px] text-gray-400">
                        {eventTypeLabel(n.type)} · {timeAgo(n.createdAt)}
                      </span>
                    </span>
                  </button>
                ))
              )}
              {nextPage && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => load(nextPage, tab, true)}
                  className="w-full px-4 py-3 text-center text-xs font-semibold text-blue-600 hover:bg-gray-50 disabled:text-gray-400"
                >
                  {loading ? "Loading…" : "View all"}
                </button>
              )}
            </div>
            <a href="/settings#notifications" className="border-t border-gray-100 px-4 py-2.5 text-center text-xs font-semibold text-gray-500 hover:text-blue-600">
              Notification settings
            </a>
          </div>,
          document.body
        )}
    </>
  );
}
