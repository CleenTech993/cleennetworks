// Who may open which tenant-console page. This only shapes the UI (menu + URL guard);
// the real enforcement is in the database (supabase/migrations/20261024000000_role_based_access.sql).
// Keep the two in step: a page should be reachable only by roles that can read what it needs.

export type AppRole =
  | "super_admin"
  | "tenant_admin"
  | "technician"
  | "billing_agent"
  | "support_staff"
  | "end_user"
  | "demo_viewer";

const A: AppRole = "tenant_admin";
const T: AppRole = "technician";
const B: AppRole = "billing_agent";
const S: AppRole = "support_staff";
const D: AppRole = "demo_viewer";

/** Page path prefix -> roles allowed. Anything under /tenant not listed here is admin-only. */
const PAGE_ROLES: Record<string, AppRole[]> = {
  "/tenant/routers": [A, T],
  "/tenant/recovery": [A, T],
  "/tenant/command-centre": [A, T, B, S],
  "/tenant/network-planner": [A, T],
  "/tenant/network-doctor": [A, T],
  "/tenant/hotspot": [A, T],
  "/tenant/devices": [A, T, S],
  "/tenant/shop": [A],
  "/tenant/pppoe": [A, T],
  "/tenant/static-ips": [A, T],
  "/tenant/portal": [A],
  "/tenant/packages": [A],
  "/tenant/customers": [A, T, B, S],
  "/tenant/sessions": [A, T, S],
  "/tenant/work-orders": [A, T, S],
  "/tenant/inventory": [A, T, S],
  "/tenant/customer-billing": [A, B],
  "/tenant/insights": [A, B],
  "/tenant/payments": [A, B],
  "/tenant/billing": [A, B],
  "/tenant/sms": [A],
  "/tenant/communications": [A],
  "/tenant/tickets": [A, T, S],
  "/tenant/team": [A],
  "/tenant/audit": [A],
  "/tenant/settings": [A],
  "/tenant/developer": [A],
  "/tenant/migration": [A],
};

/** Roles that may see revenue figures. */
export const REVENUE_ROLES: AppRole[] = [A, B, D];

const DEMO_VIEWER_PAGES = [
  "/tenant",
  "/tenant/noc",
  "/tenant/routers",
  "/tenant/hotspot",
  "/tenant/devices",
  "/tenant/pppoe",
  "/tenant/portal",
  "/tenant/packages",
  "/tenant/customers",
  "/tenant/sessions",
  "/tenant/work-orders",
  "/tenant/inventory",
  "/tenant/payments",
  "/tenant/tickets",
];

export function hasAnyRole(roles: readonly AppRole[], allowed: readonly AppRole[]): boolean {
  return roles.includes("super_admin") || roles.some((r) => allowed.includes(r));
}

export function canAccessPage(roles: readonly AppRole[], pathname: string): boolean {
  if (roles.includes(D)) {
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    return DEMO_VIEWER_PAGES.some((page) => path === page || path.startsWith(page + "/"));
  }
  if (roles.includes("super_admin")) return true;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === "/tenant") return roles.some((r) => r !== "end_user"); // overview: any staff role
  const prefix = Object.keys(PAGE_ROLES).find((p) => path === p || path.startsWith(p + "/"));
  return hasAnyRole(roles, prefix ? PAGE_ROLES[prefix] : [A]);
}
