// Receives readings from the scale bridge (ESP32, Raspberry Pi or a tablet app next to the scale).
// Body: { scale_id, weight_kg, read_at (ISO), signature }
// signature = hex HMAC-SHA256(scale secret, `${scale_id}|${weight_kg}|${read_at}`)
// The yard screen listens on Realtime for new rows in scale_readings for its scale.
// Deploy with --no-verify-jwt (devices have no user session; the HMAC is the auth).
import { adminClient, cors, hmacHex, json, safeEqual } from "../_shared/util.ts";

const MAX_SKEW_MS = 120_000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const b = await req.json().catch(() => null);
  const weight = Number(b?.weight_kg);
  if (!b?.scale_id || !b?.read_at || !b?.signature || !(weight > 0)) return json({ error: "bad request" }, 400);

  const readAt = Date.parse(b.read_at);
  if (!Number.isFinite(readAt) || Math.abs(Date.now() - readAt) > MAX_SKEW_MS) {
    return json({ error: "stale or future reading; check the bridge clock" }, 400);
  }

  const db = adminClient();
  const { data: scale } = await db.from("scales").select("id, org_id, active, capacity_kg").eq("id", b.scale_id).maybeSingle();
  if (!scale?.active) return json({ error: "unknown scale" }, 404);
  if (scale.capacity_kg && weight > Number(scale.capacity_kg)) return json({ error: "over scale capacity" }, 400);

  const { data: sec } = await db.from("scale_secrets").select("secret").eq("scale_id", scale.id).single();
  if (!sec) return json({ error: "scale has no secret yet; open Org → Team & sites and press Show" }, 401);
  const expected = await hmacHex(sec.secret, `${b.scale_id}|${b.weight_kg}|${b.read_at}`);
  if (!safeEqual(expected, String(b.signature).toLowerCase())) return json({ error: "bad signature" }, 401);

  const { data, error } = await db.from("scale_readings")
    .insert({ org_id: scale.org_id, scale_id: scale.id, weight_kg: weight, read_at: b.read_at })
    .select("id, weight_kg, read_at").single();
  if (error) return json({ error: error.message }, 500);
  await db.from("scales").update({ last_seen_at: new Date().toISOString() }).eq("id", scale.id);
  return json(data, 201);
});
