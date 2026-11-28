import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";

// Invite and password-reset emails land here. Point the Supabase email templates at
// {{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite (or recovery).
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const db = await supabaseServer();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const { error } = code
    ? await db.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await db.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("missing code") };

  if (error) return NextResponse.redirect(new URL("/login", req.url));
  const next = type === "invite" || type === "recovery" ? "/account" : "/";
  return NextResponse.redirect(new URL(next, req.url));
}
