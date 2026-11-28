import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";

// Confirmation, invite and password-reset links land here.
// PKCE links carry ?code=; template links can carry ?token_hash=&type=.
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const db = await supabaseServer();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const nextParam = url.searchParams.get("next");

  const { error } = code
    ? await db.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await db.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("missing code") };

  if (error) return NextResponse.redirect(new URL("/login?link=expired", req.url));
  // only same-site relative paths, never an open redirect
  const safeNext = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : null;
  const next = safeNext ?? (type === "invite" || type === "recovery" ? "/account" : "/");
  return NextResponse.redirect(new URL(next, req.url));
}
