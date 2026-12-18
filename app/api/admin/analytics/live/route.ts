import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { getLiveVisitors } from "@/lib/analytics/visitors";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;
  const result = await getLiveVisitors();
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
