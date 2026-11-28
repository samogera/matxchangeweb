import { adminClient, env } from "./util.ts";

const BASE = () =>
  Deno.env.get("DARAJA_ENV") === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";

let cached: { token: string; expires: number } | null = null;

export async function darajaToken(): Promise<string> {
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;
  const basic = btoa(`${env("DARAJA_CONSUMER_KEY")}:${env("DARAJA_CONSUMER_SECRET")}`);
  const res = await fetch(`${BASE()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${basic}` },
  });
  if (!res.ok) throw new Error(`Daraja OAuth failed: ${res.status} ${await res.text()}`);
  const body = await res.json();
  cached = { token: body.access_token, expires: Date.now() + Number(body.expires_in ?? 3599) * 1000 };
  return cached.token;
}

export interface B2CRequest {
  originatorConversationId: string;
  phone: string; // 2547XXXXXXXX
  amountKes: number; // whole shillings
  remarks: string;
  occasion?: string;
}

/**
 * Sends a B2C BusinessPayment. Daraja answers with an acknowledgement only;
 * the real outcome arrives later at ResultURL (the mpesa-result function).
 */
export async function sendB2C(r: B2CRequest) {
  const { data: token } = await adminClient().rpc("read_secret", { p_name: "daraja_callback_token" });
  if (!token) throw new Error("daraja_callback_token missing in Vault");
  const resultBase = `${env("SUPABASE_URL")}/functions/v1/mpesa-result?token=${encodeURIComponent(token as string)}`;
  const payload = {
    OriginatorConversationID: r.originatorConversationId,
    InitiatorName: env("DARAJA_INITIATOR_NAME"),
    SecurityCredential: env("DARAJA_SECURITY_CREDENTIAL"), // initiator password encrypted with Safaricom's cert
    CommandID: "BusinessPayment",
    Amount: r.amountKes,
    PartyA: env("DARAJA_B2C_SHORTCODE"),
    PartyB: r.phone,
    Remarks: r.remarks.slice(0, 100),
    QueueTimeOutURL: `${resultBase}&kind=timeout`,
    ResultURL: `${resultBase}&kind=result`,
    Occasion: (r.occasion ?? "").slice(0, 100),
  };
  const res = await fetch(`${BASE()}/mpesa/b2c/v3/paymentrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await darajaToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const ack = await res.json().catch(() => ({ errorMessage: `HTTP ${res.status}` }));
  const accepted = res.ok && String(ack.ResponseCode ?? "") === "0";
  // never store the credential
  const { SecurityCredential: _omit, ...logged } = payload;
  return { accepted, ack, request: logged };
}
