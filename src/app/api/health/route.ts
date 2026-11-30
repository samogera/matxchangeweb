import { runChecks } from "@/lib/health";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

/** Public health endpoint for the status page and uptime monitors. Reports only up/down and timings. */
export async function GET() {
  const body = await runChecks();
  return Response.json(body, {
    status: body.overall === "down" ? 503 : 200,
    headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=30", "Access-Control-Allow-Origin": "*" },
  });
}
