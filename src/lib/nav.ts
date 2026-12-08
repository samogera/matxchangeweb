import type { NavItem } from "@/components/SideNav";
import type { Role } from "./session";

export const ORG_NAV: NavItem[] = [
  ["/org", "Dashboard", "overview"],
  ["#", "Operations"],
  ["/yard", "Weigh-in", "scale"], ["/yard/receipts", "Receipts", "receipts"], ["/yard/batches", "Batches & stock", "batches"],
  ["#", "Logistics"],
  ["/fleet/trips", "Trips & tracking", "orders"], ["/fleet", "Fleet", "market"], ["/fleet/drivers", "Drivers", "users"], ["/fleet/reports", "Driver reports", "audit"], ["/fleet/clients", "Businesses", "orgs"],
  ["#", "Commercial"],
  ["/org/prices", "Prices", "prices"], ["/org/sales", "Sales & marketplace", "sales"], ["/org/market", "Marketplace view", "market"], ["/org/epr", "EPR credits", "epr"],
  ["#", "Money"],
  ["/finance/payouts", "Payouts", "payouts"], ["/finance/invoices", "Invoices", "invoices"],
  ["/money", "Finances", "finance"], ["/money/invoices", "Client invoices", "invoices"], ["/money/suppliers", "Suppliers", "orgs"],
  ["#", "Organization"],
  ["/org/reports", "Performance report", "sales"], ["/reports", "Waste reports", "epr"], ["/audit", "Activity", "audit"],
  ["/org/plan", "Plan & billing", "finance"], ["/org/settings", "Settings", "team"],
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
  ["/admin/orgs", "Organizations", "orgs"], ["/admin/plans", "Plan requests", "invoices"], ["/admin/users", "Users & roles", "users"], ["/admin/messages", "Inbox", "invoices"], ["/admin/collectors", "Collectors", "collectors"],
  ["#", "Flows"],
  ["/admin/fleet", "Live fleet", "market"], ["/admin/payouts", "Payouts", "payouts"],
  ["/admin/marketplace", "Marketplace", "sales"], ["/admin/epr", "EPR registry", "epr"], ["/admin/carbon", "Carbon credits", "epr"],
  ["#", "Platform"],
  ["/reports", "Waste reports", "epr"], ["/admin/report-routing", "Report routing", "orgs"], ["/map", "Network map", "orgs"], ["/admin/materials", "Materials", "materials"],
  ["/admin/system", "System health", "system"], ["/audit", "Activity", "receipts"],
];

const REPORTS: NavItem[] = [["#", "Community"], ["/reports", "Waste reports", "epr"]];
const COMPANY: NavItem[] = [["#", "Organization"], ["/company", "Organization profile", "orgs"]];

/** Navigation for every role, used by shared pages such as reports and the map. */
export function fullNav(role: Role): NavItem[] {
  switch (role) {
    case "super_admin": return ADMIN_NAV;
    case "org_admin": return ORG_NAV;
    case "yard_operator": return [...YARD_NAV, ...REPORTS, ...COMPANY];
    case "finance": return [["/finance", "Wallet", "finance"], ["/money", "Finances", "finance"], ["/money/invoices", "Client invoices", "invoices"], ["/money/suppliers", "Suppliers", "orgs"], ["/finance/payouts", "Payouts", "payouts"], ["/finance/invoices", "Invoices", "invoices"], ...REPORTS, ...COMPANY];
    case "regulator": return [["/reports", "Waste reports", "epr"], ["/map", "Network map", "orgs"], ["/regulator/vehicles", "Vehicles & licences", "market"], ["#", "Records"], ["/audit", "Activity", "audit"], ...COMPANY];
    case "collector": return [["/me", "My earnings", "earnings"], ["/me/wallet", "Wallet", "payouts"], ["/me/sell", "Where to sell", "orgs"], ["/reports", "My reports", "epr"]];
    case "buyer": return [["/buyer", "Overview", "overview"], ["/buyer/market", "Marketplace", "market"], ["/buyer/orders", "Orders & deliveries", "orders"], ["/money", "Finances", "finance"], ["/money/invoices", "Client invoices", "invoices"], ["/money/suppliers", "Suppliers", "orgs"], ...REPORTS, ...COMPANY];
    case "producer": return [["/producer", "EPR credits", "epr"], ["/money", "Finances", "finance"], ["/money/invoices", "Client invoices", "invoices"], ["/money/suppliers", "Suppliers", "orgs"], ...REPORTS, ...COMPANY];
    case "fleet_manager": return [["#", "Logistics"], ["/fleet", "Fleet", "market"], ["/fleet/trips", "Trips & tracking", "orders"], ["/fleet/drivers", "Drivers", "users"], ["/fleet/reports", "Driver reports", "audit"], ["/fleet/clients", "Businesses", "orgs"], ["/money", "Finances", "finance"], ["/money/invoices", "Client invoices", "invoices"], ["/money/suppliers", "Suppliers", "orgs"], ...REPORTS, ...COMPANY];
    case "driver": return [["/drive", "My vehicle", "orders"], ["/reports", "Reports", "epr"], ...COMPANY];
    default: return [["/audit", "Activity", "audit"], ...REPORTS];
  }
}

export const navFor = (role: Role): NavItem[] => (role === "org_admin" ? ORG_NAV : role === "super_admin" ? ADMIN_NAV : role === "fleet_manager" ? fullNav(role) : YARD_NAV);
