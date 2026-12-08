import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

// Refreshes the Supabase session cookie on every request and sends signed-out users to /login.
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const db = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list: { name: string; value: string; options: CookieOptions }[]) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const path = req.nextUrl.pathname;
  const open = path === "/" || path.startsWith("/login") || path.startsWith("/auth") || path.startsWith("/signup") || path.startsWith("/forgot-password")
    || path.startsWith("/privacy") || path.startsWith("/refunds") || path.startsWith("/help") || path.startsWith("/waste-management-platform-kenya") || ["/collectors", "/yards", "/recyclers", "/producers", "/counties", "/pricing"].includes(path) || path.startsWith("/terms") || path.startsWith("/cookies") || path === "/open-source" || path === "/impact" || path === "/report-partners" || path.startsWith("/api/open-data/")
    || path === "/robots.txt" || path === "/sitemap.xml" || path === "/llms.txt" || path === "/api/health" || path.startsWith("/pay/") || path === "/status" || path.startsWith("/status/") || path === "/0c648dfbe7ab4ed2bb7e5588bba7e3c0.txt" || path.startsWith("/opengraph-image");
  try {
    const { data } = await db.auth.getUser();
    if (!data.user && !open) return NextResponse.redirect(new URL("/login", req.url));
  } catch (e) {
    // Never take the whole site down if Auth is briefly unreachable: pages re-check the session themselves.
    console.error("middleware auth check failed", e);
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:png|svg|jpg|jpeg|webp|avif|ico|webmanifest|woff2?)$).*)"],
};
