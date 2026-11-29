import type { NavItem } from "@/components/SideNav";
import type { Role } from "./session";

export const ORG_NAV: NavItem[] = [
  ["/org", "Dashboard", "overview"],
  ["#", "Operations"],
  ["/yard", "Weigh-in", "scale"], ["/yard/receipts", "Receipts", "receipts"], ["/yard/batches", "Batches & stock", "batches"],
  ["#", "Logistics"],
  ["/fleet/trips", "Trips & tracking", "orders"], ["/fleet", "Fleet", "market"],
  ["#", "Commercial"],
  ["/org/prices", "Prices", "prices"], ["/org/sales", "Sales & marketplace", "sales"], ["/org/epr", "EPR credits", "epr"],
  ["#", "Money"],
  ["/finance/payouts", "Payouts", "payouts"], ["/finance/invoices", "Invoices", "invoices"],
  ["#", "Organization"],
  ["/org/reports", "Performance report", "sales"], ["/reports", "Waste reports", "epr"], ["/map", "Network map", "orgs"],
  ["/org/settings", "Team & sites", "team"], ["/audit", "Audit log", "audit"],
];

export const YARD_NAV: NavItem[] = [
  ["#", "Yard"],
  ["/yard", "Weigh-in", "scale"], ["/yard/receipts", "Receipts", "receipts"],
  ["/yard/collectors", "Collectors", "collectors"], ["/yard/batches", "Batches & stock", "batches"],
  ["#", "Logistics"],
  ["/fleet/trips", "Trips & tracking", "orders"], ["/fleet", "Fleet", "market"],
];

export const ADMIN_NAV: NavItem[] = [
  ["/admin", "Overview", "overview"],
  ["#", "Network"],
  ["/admin/orgs", "Organizations", "orgs"], ["/admin/users", "Users & roles", "users"], ["/admin/messages", "Inbox", "invoices"], ["/admin/collectors", "Collectors", "collectors"],
  ["#", "Flows"],
  ["/admin/fleet", "Live fleet", "market"], ["/admin/payouts", "Payouts", "payouts"],
  ["/admin/marketplace", "Marketplace", "sales"], ["/admin/epr", "EPR registry", "epr"], ["/admin/carbon", "Carbon credits", "epr"],
  ["#", "Platform"],
  ["/reports", "Waste reports", "epr"], ["/map", "Network map", "orgs"], ["/admin/materials", "Materials", "materials"],
  ["/admin/system", "System health", "system"], ["/audit", "Audit log", "receipts"],
];

const REPORTS: NavItem[] = [["#", "Community"], ["/reports", "Waste reports", "epr"]];

/** Navigation for every role, used by shared pages such as reports and the map. */
export function fullNav(role: Role): NavItem[] {
  switch (role) {
    case "super_admin": return ADMIN_NAV;
    case "org_admin": return ORG_NAV;
    case "yard_operator": return [...YARD_NAV, ...REPORTS, ["/map", "Network map", "orgs"]];
    case "finance": return [["/finance", "Wallet", "finance"], ["/finance/payouts", "Payouts", "payouts"], ["/finance/invoices", "Invoices", "invoices"], ...REPORTS];
    case "regulator": return [["/reports", "Waste reports", "epr"], ["/map", "Network map", "orgs"], ["#", "Records"], ["/audit", "Audit log", "audit"]];
    case "collector": return [["/me", "My earnings", "earnings"], ["/me/wallet", "Wallet", "payouts"], ["/me/sell", "Where to sell", "orgs"], ["/reports", "My reports", "epr"]];
    case "buyer": return [["/buyer", "Overview", "overview"], ["/buyer/market", "Marketplace", "market"], ["/buyer/orders", "Orders & deliveries", "orders"], ...REPORTS];
    case "producer": return [["/producer", "EPR credits", "epr"], ...REPORTS];
    case "fleet_manager": return [["#", "Logistics"], ["/fleet", "Fleet & drivers", "market"], ["/fleet/trips", "Trips & tracking", "orders"], ...REPORTS, ["/map", "Network map", "orgs"]];
    case "driver": return [["/drive", "My trip", "orders"], ["/reports", "Reports", "epr"]];
    default: return [["/audit", "Audit log", "audit"], ...REPORTS];
  }
}

export const navFor = (role: Role): NavItem[] => (role === "org_admin" ? ORG_NAV : role === "super_admin" ? ADMIN_NAV : role === "fleet_manager" ? fullNav(role) : YARD_NAV);
