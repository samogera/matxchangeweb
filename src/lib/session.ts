import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

export type Role =
  | "super_admin" | "org_admin" | "yard_operator" | "finance"
  | "collector" | "buyer" | "producer" | "auditor" | "driver" | "regulator" | "fleet_manager";

export interface Me {
  id: string;
  role: Role;
  org_id: string | null;
  site_id: string | null;
  full_name: string | null;
  org_name: string | null;
  org_logo: string | null;
  onboarded: boolean;
  requested_role: Role | null;
  requested_org: string | null;
  email: string | null;
  avatar_url: string | null;
  title: string | null;
  notify: { email?: Record<string, boolean>; digest?: boolean } | null;
  /** The organization runs its own trucks (fleet pages are shown only then). */
  has_fleet: boolean;
}

/** Home portal for each role. */
export const HOME: Record<Role, string> = {
  super_admin: "/admin",
  org_admin: "/org",
  yard_operator: "/yard",
  finance: "/finance",
  collector: "/me",
  buyer: "/buyer",
  producer: "/producer",
  auditor: "/audit",
  driver: "/drive",
  regulator: "/reports",
  fleet_manager: "/fleet",
};

/** Which roles may open which portal. RLS is the real guard; this keeps the UI tidy. */
export const PORTAL_ROLES: Record<string, Role[]> = {
  "/admin": ["super_admin"],
  "/org": ["org_admin", "super_admin"],
  "/yard": ["yard_operator", "org_admin"],
  "/finance": ["finance", "org_admin"],
  "/me": ["collector"],
  "/buyer": ["buyer"],
  "/producer": ["producer"],
  "/audit": ["auditor", "org_admin", "super_admin"],
  "/fleet": ["org_admin", "yard_operator", "fleet_manager"],
  "/drive": ["driver"],
  "/company": ["org_admin", "yard_operator", "finance", "auditor", "buyer", "producer", "fleet_manager", "regulator", "driver"],
  "/money": ["org_admin", "finance", "buyer", "producer", "fleet_manager", "auditor"],
};

export async function getMe(): Promise<Me | null> {
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return null;
  const { data } = await db
    .from("profiles")
    .select("id, role, org_id, site_id, full_name, onboarded, requested_role, requested_org, avatar_url, title, notify, phone, organizations(name, has_fleet, logo_path)")
    .eq("id", auth.user.id)
    .single();
  if (!data) return null;
  const org = data.organizations as unknown as { name: string; has_fleet: boolean; logo_path: string | null } | null;
  const meta = (auth.user.user_metadata ?? {}) as { full_name?: string; name?: string };
  const email = auth.user.email ?? null;
  // Greet people by name even before they fill in their profile (Google gives us one; otherwise use the email).
  const fromEmail = email ? email.split("@")[0].split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ") : null;
  const full_name = data.full_name || meta.full_name || meta.name || fromEmail;
  return { ...data, full_name, email, org_name: org?.name ?? null, org_logo: org?.logo_path ?? null, has_fleet: data.role === "fleet_manager" || data.role === "driver" || !!org?.has_fleet } as Me;
}

/** Use at the top of every portal layout. */
export async function requirePortal(portal: keyof typeof PORTAL_ROLES): Promise<Me> {
  const me = await getMe();
  if (!me) redirect("/login");
  if (!PORTAL_ROLES[portal].includes(me.role)) redirect(HOME[me.role]);
  return me;
}

/** Any signed-in user (pages every role can open, e.g. reports). */
export async function requireMe(): Promise<Me> {
  const me = await getMe();
  if (!me) redirect("/login");
  return me;
}
