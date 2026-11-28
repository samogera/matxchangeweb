// Example scale bridge (Node 18+). Port the same 10 lines to an ESP32 or a tablet app.
// Reads a weight (here from argv; on hardware, from the scale's serial/Bluetooth output when it is stable),
// signs it, and posts it to the scale-ingest function. The yard screen shows it within a second.
//
//   SUPABASE_URL=https://<ref>.supabase.co SCALE_ID=<uuid> SCALE_SECRET=<hex> node send-reading.mjs 12.4
import { createHmac } from "node:crypto";

const { SUPABASE_URL, SCALE_ID, SCALE_SECRET } = process.env;
const weight = process.argv[2];
if (!SUPABASE_URL || !SCALE_ID || !SCALE_SECRET || !(Number(weight) > 0)) {
  console.error("usage: SUPABASE_URL=… SCALE_ID=… SCALE_SECRET=… node send-reading.mjs <kg>");
  process.exit(1);
}

const read_at = new Date().toISOString(); // keep the bridge clock on NTP: readings over 2 min off are rejected
const signature = createHmac("sha256", SCALE_SECRET).update(`${SCALE_ID}|${weight}|${read_at}`).digest("hex");

const res = await fetch(`${SUPABASE_URL}/functions/v1/scale-ingest`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ scale_id: SCALE_ID, weight_kg: weight, read_at, signature }),
});
console.log(res.status, await res.text());
