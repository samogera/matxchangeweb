// Org admin adds a staff member, buyer or producer user.
// Body: { email?, phone?, full_name, role, site_id?, org_id? (super admin only) }
import { adminClient, cors, json, userClient } from "../_shared/util.ts";

const ORG_ADMIN_CAN_GRANT = ["org_admin", "yard_operator", "finance", "auditor", "driver", "fleet_manager", "buyer", "producer"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const caller = userClient(req);
  const { data: me } = await caller.auth.getUser();
  if (!me.user) return json({ error: "unauthorized" }, 401);

  const db = adminClient();
  const { data: profile } = await db.from("profiles").select("org_id, role").eq("id", me.user.id).single();
  const b = await req.json();
  const isSuper = profile?.role === "super_admin";
  if (!isSuper && profile?.role !== "org_admin") return json({ error: "only org admins can invite" }, 403);
  if (!isSuper && !ORG_ADMIN_CAN_GRANT.includes(b.role)) return json({ error: "role not allowed" }, 403);
  const orgId = isSuper && b.org_id ? b.org_id : profile!.org_id;
  if (!b.email && !b.phone) return json({ error: "email or phone required" }, 400);

  let userId: string | undefined;
  if (b.email) {
    const { data, error } = await db.auth.admin.inviteUserByEmail(b.email, { data: { full_name: b.full_name } });
    if (error) return json({ error: error.message }, 400);
    userId = data.user?.id;
  } else {
    const { data, error } = await db.auth.admin.createUser({
      phone: b.phone, phone_confirm: true, user_metadata: { full_name: b.full_name },
    });
    if (error) return json({ error: error.message }, 400);
    userId = data.user?.id;
  }

  const { data: existing } = await db.from("profiles").select("org_id").eq("id", userId!).single();
  if (existing?.org_id && existing.org_id !== orgId) return json({ error: "user belongs to another organization" }, 409);

  const { error } = await db.from("profiles").update({
    org_id: orgId, role: b.role, site_id: b.site_id ?? null, full_name: b.full_name, phone: b.phone ?? null,
  }).eq("id", userId!);
  if (error) return json({ error: error.message }, 500);
  return json({ user_id: userId });
});
