import type { PortfolioEntityType } from "@/lib/portfolioEntity";
import { LIST_VIEW_PATHS } from "@/lib/openListFilters";

/** Where a saved filter set was made, as a short label and the page to reopen it on. */
export type ScopeTarget = { href: string; label: string };

/**
 * Maps the `scope` tag stored with a saved filter set (see ListViewPortfolioBar)
 * to the page that consumes it. Returns null when the page cannot be resolved.
 */
export function scopeTarget(
  entityType: PortfolioEntityType,
  scope: string | null
): ScopeTarget | null {
  if (!scope) {
    const path = LIST_VIEW_PATHS[entityType];
    return path ? { href: path, label: "List view" } : null;
  }
  const parts = scope.split(":");
  const head = parts[0];
  const arg = parts[1];
  const own = parts[2]?.startsWith("own");
  const dashed = (v: string | undefined) => {
    const m = v?.match(/^(sector|sub-sector|investor|advisor)-(\d+)$/);
    return m ? { kind: m[1], id: m[2] } : null;
  };
  switch (head) {
    case "sector":
      return arg
        ? {
            href: `/sector/${arg}?tab=${own ? "public" : "all"}`,
            label: "Sector page",
          }
        : null;
    case "sub-sector":
      return arg
        ? { href: `/sub-sector/${arg}?tab=all`, label: "Sub-sector page" }
        : null;
    case "investor-portfolio":
      return arg
        ? { href: `/investors/${arg}?view=portfolio`, label: "Investor portfolio" }
        : null;
    case "transaction-comps": {
      const d = dashed(arg);
      if (!d) return { href: "/transaction-comps", label: "Transaction comps" };
      return {
        href: `/${d.kind}/${d.id}?tab=transaction_comps`,
        label: "Transaction comps",
      };
    }
    case "deal-radar": {
      const d = dashed(arg);
      if (!d) return { href: "/deal-radar", label: "Deal Radar" };
      return { href: `/${d.kind}/${d.id}?tab=deal_radar`, label: "Deal Radar" };
    }
    case "corporate-events": {
      const d = dashed(arg);
      if (!arg || arg === "admin")
        return { href: "/corporate-events", label: "Corporate events" };
      if (!d) return null;
      if (d.kind === "investor")
        return {
          href: `/investors/${d.id}?view=corporate-events`,
          label: "Investor events",
        };
      if (d.kind === "advisor")
        return {
          href: `/corporate-events?filter_advisor_ids=${d.id}`,
          label: "Corporate events",
        };
      return {
        href: `/${d.kind}/${d.id}?tab=transactions`,
        label: "Corporate events",
      };
    }
    default:
      return null;
  }
}
