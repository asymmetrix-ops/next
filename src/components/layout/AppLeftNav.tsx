"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Bars3Icon,
  HomeIcon,
  BuildingOfficeIcon,
  ChartBarIcon,
  Squares2X2Icon,
  UsersIcon,
  BriefcaseIcon,
  UserGroupIcon,
  CalendarDaysIcon,
  LightBulbIcon,
  BanknotesIcon,
  BookmarkIcon,
  Cog6ToothIcon,
  SignalIcon,
  NewspaperIcon,
  ScaleIcon,
  ArrowRightOnRectangleIcon,
  MoonIcon,
  SunIcon,
} from "@heroicons/react/24/outline";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { dashboardApiService } from "@/lib/dashboardApi";
import { trackLogout } from "@/lib/tracking";
import { getInitials } from "@/lib/userDisplay";
import { useGlobalSearch } from "@/components/search/GlobalSearchProvider";
import { GlobalSearchTrigger } from "@/components/search/GlobalSearchTrigger";
import { useNavOpen } from "./NavOpenContext";

type NavCounts = {
  companies?: number;
  corporateEvents?: number;
  investors?: number;
  advisors?: number;
  individuals?: number;
  sectors?: number;
  subSectors?: number;
  insightsAnalysis?: number;
  financialIntelligence?: number;
  dealRadar?: number;
  news?: number;
  transactionComps?: number;
};

type NavSection = {
  key: keyof NavCounts;
  label: string;
  href: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  isActive: (pathname: string) => boolean;
  comingSoon?: boolean;
  /** Tiny pill after the label, e.g. "New". */
  badge?: string;
};

const SECTIONS: NavSection[] = [
  {
    key: "news",
    label: "News",
    href: "/news",
    icon: NewspaperIcon,
    isActive: (p) => p.startsWith("/news"),
    badge: "New",
  },
  {
    key: "dealRadar",
    label: "Deal Radar",
    href: "/deal-radar",
    icon: SignalIcon,
    badge: "New",
    isActive: (p) => p.startsWith("/deal-radar"),
  },
  {
    key: "insightsAnalysis",
    label: "Insights & Analysis",
    href: "/insights-analysis",
    icon: LightBulbIcon,
    isActive: (p) =>
      p.startsWith("/insights-analysis") || p.startsWith("/article/"),
  },
  {
    key: "companies",
    label: "Companies",
    href: "/companies",
    icon: BuildingOfficeIcon,
    isActive: (p) =>
      p.startsWith("/companies") ||
      p.startsWith("/company/"),
  },
  {
    key: "financialIntelligence",
    label: "Financial Intelligence",
    href: "/financial-intelligence",
    icon: BanknotesIcon,
    isActive: (p) => p.startsWith("/financial-intelligence"),
  },
  {
    key: "corporateEvents",
    label: "Corporate Events",
    href: "/corporate-events",
    icon: CalendarDaysIcon,
    isActive: (p) =>
      p.startsWith("/corporate-events") || p.startsWith("/corporate-event/"),
  },
  {
    key: "transactionComps",
    label: "Transaction Comps",
    href: "/transaction-comps",
    icon: ScaleIcon,
    badge: "New",
    isActive: (p) => p.startsWith("/transaction-comps"),
  },
  {
    key: "sectors",
    label: "Sectors",
    href: "/sectors",
    icon: ChartBarIcon,
    isActive: (p) => p.startsWith("/sectors") || p.startsWith("/sector/"),
  },
  {
    key: "subSectors",
    label: "Secondary Sectors",
    href: "/sub-sectors",
    icon: Squares2X2Icon,
    isActive: (p) =>
      p.startsWith("/sub-sectors") || p.startsWith("/sub-sector/"),
  },
  {
    key: "investors",
    label: "Investors",
    href: "/investors",
    icon: UsersIcon,
    isActive: (p) => p.startsWith("/investors") || p.startsWith("/investor/"),
  },
  {
    key: "advisors",
    label: "Advisors",
    href: "/advisors",
    icon: BriefcaseIcon,
    isActive: (p) => p.startsWith("/advisors") || p.startsWith("/advisor/"),
  },
  {
    key: "individuals",
    label: "Individuals",
    href: "/individuals",
    icon: UserGroupIcon,
    isActive: (p) =>
      p.startsWith("/individuals") || p.startsWith("/individual/"),
  },
];

const MY_PORTFOLIO_HREF = "/my-portfolio";
const DASHBOARD_HREF = "/home-user";

/** Expanded / collapsed widths — keep in sync with Tailwind width transition. */
const NAV_WIDTH_EXPANDED_PX = 240;
const NAV_WIDTH_COLLAPSED_PX = 64;

const NAV_SLIDE_EASE = "cubic-bezier(0.4, 0, 0.2, 1)";
const NAV_SLIDE_MS = 320;

const navRevealClass = (open: boolean) =>
  [
    "min-w-0 overflow-hidden whitespace-nowrap transition-[max-width,opacity] motion-reduce:transition-none",
    open ? "max-w-[182px] opacity-100" : "max-w-0 opacity-0",
  ].join(" ");

function formatCount(n: number | undefined): string | null {
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return null;
  return n.toLocaleString();
}

export default function AppLeftNav({
  activeSection,
}: {
  activeSection?: string;
} = {}) {
  const pathname = usePathname() || "";
  const router = useRouter();
  const { user, logout } = useAuth();
  const { resolvedTheme, setPreference } = useTheme();
  const isDark = resolvedTheme === "dark";
  // Shared via context (not local state) so page content — e.g. the
  // Insights & Analysis grid — can read open/collapsed too, and so it
  // persists across navigations instead of resetting on every page mount.
  const { open, setOpen } = useNavOpen();
  const { openSearch } = useGlobalSearch();
  const [counts, setCounts] = useState<NavCounts>({});

  const toggleOpen = () => setOpen((v) => !v);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const [
        companiesRes,
        eventsRes,
        individualsRes,
        sectorsRes,
        subSectorsRes,
        advisorsRes,
        investorsRes,
      ] = await Promise.allSettled([
        dashboardApiService.getHeroScreenStatisticCompanies(),
        dashboardApiService.getHeroScreenStatisticEventsCount(),
        dashboardApiService.getAllIndividualsCount(),
        dashboardApiService.getHeroScreenStatisticSectors(),
        dashboardApiService.getSecondarySectorsCount(),
        dashboardApiService.getHeroScreenStatisticAdvisorsCount(),
        dashboardApiService.getHeroScreenStatisticInvestors(),
      ]);
      if (cancelled) return;

      const next: NavCounts = {};

      if (companiesRes.status === "fulfilled") {
        const n = Number(companiesRes.value);
        if (Number.isFinite(n)) next.companies = n;
      }
      if (eventsRes.status === "fulfilled") {
        const v = eventsRes.value as unknown as Record<string, unknown>;
        const n = Number(v?.Corporate_Events_count);
        if (Number.isFinite(n)) next.corporateEvents = n;
      }
      if (individualsRes.status === "fulfilled") {
        const v = individualsRes.value as unknown as Record<string, unknown>;
        const n = Number(v?.count);
        if (Number.isFinite(n)) next.individuals = n;
      }
      if (sectorsRes.status === "fulfilled") {
        const v = sectorsRes.value as unknown as Record<string, unknown>;
        const n = Number(v?.primarySectors);
        if (Number.isFinite(n)) next.sectors = n;
      }
      if (subSectorsRes.status === "fulfilled") {
        const v = subSectorsRes.value as unknown as Record<string, unknown>;
        const n = Number(v?.total_count);
        if (Number.isFinite(n)) next.subSectors = n;
      }
      if (advisorsRes.status === "fulfilled") {
        const v = advisorsRes.value as unknown as Record<string, unknown>;
        const n = Number(v?.Advisorc_companies_count);
        if (Number.isFinite(n)) next.advisors = n;
      }
      if (investorsRes.status === "fulfilled") {
        const v = investorsRes.value as unknown as Record<string, unknown>;
        const pe = Number(v?.peInvestors) || 0;
        const vc = Number(v?.vcInvestors) || 0;
        const total = pe + vc;
        if (total > 0) next.investors = total;
      }

      setCounts((prev) => ({ ...prev, ...next }));
    };

    run().catch(() => {
      // Leave counts unset — nav renders without a number rather than a fake one.
    });

    const runInsightsCount = async () => {
      const token = localStorage.getItem("asymmetrix_auth_token");
      if (!token) return;
      try {
        const params = new URLSearchParams({
          Offset: "0",
          Per_page: "1",
          portfolio_only: "false",
        });
        const res = await fetch(
          `https://xdil-abvj-o7rq.e2.xano.io/api:Z3F6JUiu:develop/Get_All_Content_Articles?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
              "X-Data-Source": "live",
            },
          }
        );
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { itemsTotal?: number };
        if (!cancelled && typeof json.itemsTotal === "number") {
          setCounts((prev) => ({ ...prev, insightsAnalysis: json.itemsTotal }));
        }
      } catch {
        // Leave unset.
      }
    };
    runInsightsCount();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = useMemo(
    () => () => {
      const userId = user?.id ? Number.parseInt(user.id, 10) : 0;
      trackLogout(Number.isFinite(userId) ? userId : 0);
      logout();
      router.push("/login");
    },
    [user?.id, logout, router]
  );

  return (
    <>
      {/* Mobile-only backdrop — tapping it collapses the drawer back down.
          `md:hidden` keeps this inert on desktop, where the sidebar never
          leaves the flow, so this can safely key off the same `open` state
          as the desktop expanded/collapsed toggle. */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}
      {/* Mobile-only floating trigger — on a phone the collapsed rail isn't
          shown at all (no permanent strip eating into content width), so
          this is the only way to open the drawer. Desktop keeps the icon
          rail's own button inside the aside below, hence `md:hidden`. */}
      {!open && (
        <button
          type="button"
          onClick={toggleOpen}
          aria-label="Expand navigation"
          aria-expanded={false}
          className="fixed left-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-600 shadow-sm transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 md:hidden"
        >
          <Bars3Icon className="h-[18px] w-[18px]" />
        </button>
      )}
      <aside
        data-entry-source="left_menu"
        className={`h-screen shrink-0 flex-col overflow-hidden border-r border-gray-200 bg-white motion-reduce:transition-none ${
          open
            ? "fixed inset-y-0 left-0 z-50 flex md:sticky md:inset-auto md:top-0 md:z-auto"
            : "hidden md:sticky md:top-0 md:z-auto md:flex"
        }`}
        style={{
          width: open ? NAV_WIDTH_EXPANDED_PX : NAV_WIDTH_COLLAPSED_PX,
          transition: `width ${NAV_SLIDE_MS}ms ${NAV_SLIDE_EASE}`,
        }}
      >
      <div className="flex shrink-0 flex-col items-start gap-1 overflow-x-hidden px-3 py-1.5">
        <Link
          href={DASHBOARD_HREF}
          className="flex h-7 w-7 shrink-0 items-center justify-center"
          aria-label="Asymmetrix Dashboard"
        >
          <Image
            src="/icons/logo.svg"
            alt="Asymmetrix"
            width={24}
            height={24}
            style={{ width: 24, height: 24, objectFit: "contain" }}
            priority
          />
        </Link>
        <button
          type="button"
          onClick={toggleOpen}
          aria-label={open ? "Collapse navigation" : "Expand navigation"}
          aria-expanded={open}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-gray-200 text-gray-600 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
        >
          <Bars3Icon className="h-4 w-4" />
        </button>
      </div>

      {/* Always rendered so the menu below keeps the same vertical position on the dashboard
          (/home-user has its own hero search): it is hidden, not removed, there. */}
      <div
        className={`shrink-0 overflow-x-hidden flex h-[46px] items-center border-b border-gray-100 px-2${open ? " [&>*]:w-full" : ""}${
          pathname.startsWith("/home-user") ? " invisible" : ""
        }`}
        aria-hidden={pathname.startsWith("/home-user") ? true : undefined}
      >
        {open ? (
          <GlobalSearchTrigger variant="sidebar" />
        ) : (
          <button
            type="button"
            onClick={openSearch}
            aria-label="Search"
            className="ml-2 flex h-7 w-7 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-blue-50 hover:text-blue-600"
          >
            <svg
              width={15}
              height={15}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </button>
        )}
      </div>

      <nav
        className="min-h-0 min-w-0 flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden px-2 pb-1 pt-1"
        style={{ scrollbarWidth: "thin", scrollbarColor: "rgb(var(--palette-text-gray-300)) transparent" }}
      >
        <NavRow
          open={open}
          href={DASHBOARD_HREF}
          label="Dashboard"
          icon={HomeIcon}
          count={null}
          active={pathname.startsWith("/home-user")}
        />
        {SECTIONS.filter((s) => !s.comingSoon).map((s) => (
          <NavRow
            key={s.key}
            open={open}
            href={s.href}
            label={s.label}
            icon={s.icon}
            count={formatCount(counts[s.key])}
            active={activeSection ? s.key === activeSection : s.isActive(pathname)}
            comingSoon={s.comingSoon}
            badge={s.badge}
          />
        ))}
        <NavRow
          open={open}
          href={MY_PORTFOLIO_HREF}
          label="My Portfolio"
          icon={BookmarkIcon}
          count={null}
          active={pathname.startsWith(MY_PORTFOLIO_HREF)}
        />
      </nav>

      <div
        className={`flex shrink-0 overflow-hidden border-t border-gray-100 p-1.5 ${
          open ? "flex-row items-center gap-1" : "flex-col items-center gap-1"
        }`}
      >
        <NotificationBell />
        <Link
          href="/settings"
          title="Settings"
          aria-label="Settings"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
            pathname.startsWith("/settings")
              ? "bg-blue-50 text-blue-600"
              : "text-gray-600 hover:bg-blue-50 hover:text-blue-600"
          }`}
        >
          <Cog6ToothIcon className="h-[17px] w-[17px]" />
        </Link>
        <button
          type="button"
          onClick={() => setPreference(isDark ? "light" : "dark")}
          title={isDark ? "Light mode" : "Dark mode"}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-blue-50 hover:text-blue-600"
        >
          {isDark ? (
            <SunIcon className="h-[17px] w-[17px]" />
          ) : (
            <MoonIcon className="h-[17px] w-[17px]" />
          )}
        </button>
        <Link
          href="/my-info"
          title="Your info"
          aria-label="Your info"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white transition-colors hover:bg-blue-700"
        >
          {getInitials(user?.name)}
        </Link>
        {open ? (
          <button
            type="button"
            onClick={handleLogout}
            className={`ml-auto px-2 text-sm font-medium text-gray-500 transition-[max-width,opacity] hover:text-blue-600 motion-reduce:transition-none ${navRevealClass(open)}`}
            style={{
              transitionDuration: `${NAV_SLIDE_MS}ms`,
              transitionTimingFunction: NAV_SLIDE_EASE,
            }}
          >
            Log out
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            aria-label="Log out"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-blue-50 hover:text-blue-600"
          >
            <ArrowRightOnRectangleIcon className="h-[17px] w-[17px]" />
          </button>
        )}
      </div>
      </aside>
    </>
  );
}

function NavRow({
  open,
  href,
  label,
  icon: Icon,
  count,
  active,
  comingSoon,
  badge,
}: {
  open: boolean;
  href: string;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  count: string | null;
  active?: boolean;
  comingSoon?: boolean;
  badge?: string;
}) {
  if (comingSoon) {
    return (
      <div
        title={`${label} (coming soon)`}
        aria-disabled="true"
        className={`flex w-full min-w-0 cursor-not-allowed items-center rounded-full py-0 pl-2 pr-2 text-sm font-medium text-gray-400 ${
          open ? "h-9" : "h-8"
        }`}
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center">
          <Icon className="h-[18px] w-[18px] shrink-0 opacity-60" />
        </span>
        <span
          className={`flex min-w-0 flex-1 items-center gap-2 ${navRevealClass(open)}`}
          style={{
            transitionDuration: `${NAV_SLIDE_MS}ms`,
            transitionTimingFunction: NAV_SLIDE_EASE,
          }}
          aria-hidden={!open}
        >
          <span className="truncate">{label}</span>
          <span className="ml-auto shrink-0 rounded-full bg-gray-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-gray-400">
            Soon
          </span>
        </span>
      </div>
    );
  }
  return (
    <Link
      href={href}
      title={label}
      className={`group flex w-full min-w-0 items-center rounded-full py-0 pl-2 pr-2 text-sm font-medium transition-colors ${
        open ? "h-9" : "h-8"
      } ${
        active
          ? "bg-blue-50 text-blue-600"
          : "text-gray-600 hover:bg-blue-50 hover:text-blue-600"
      }`}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center">
        <Icon
          className={`h-[18px] w-[18px] shrink-0 ${
            active ? "opacity-100" : "opacity-60 group-hover:opacity-100"
          }`}
        />
      </span>
      <span
        className={`flex min-w-0 flex-1 items-center gap-2 ${navRevealClass(open)}`}
        style={{
          transitionDuration: `${NAV_SLIDE_MS}ms`,
          transitionTimingFunction: NAV_SLIDE_EASE,
        }}
        aria-hidden={!open}
      >
        <span className={badge ? "whitespace-nowrap" : "min-w-0 flex-1 truncate"}>{label}</span>
        {badge && (
          // Same soft-blue pill as the dashboard eyebrow ("Live", "Weekly") and the landing chips.
          <span
            className={`inline-flex h-4 shrink-0 items-center rounded-full border px-1.5 text-[9px] font-extrabold uppercase leading-none tracking-[0.06em] text-[var(--t-azure)] ${
              active
                ? "border-[var(--c-line-c9d3fb)] bg-white"
                : "border-[var(--c-line-e2e8fd)] bg-[var(--t-azure-soft)] group-hover:border-[var(--c-line-c9d3fb)] group-hover:bg-white"
            }`}
          >
            {badge}
          </span>
        )}
        {count && open && !badge && (
          <span className="invisible ml-auto min-w-[2.75rem] shrink-0 text-right text-[10.5px] font-bold tabular-nums text-gray-400 opacity-0 transition-opacity duration-150 [@media(hover:hover)]:visible [@media(hover:hover)]:group-hover:text-blue-600 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:opacity-100">
            {count}
          </span>
        )}
      </span>
    </Link>
  );
}
