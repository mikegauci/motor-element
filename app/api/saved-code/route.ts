import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SAVED_CODE_COOKIE,
  normalizeSavedCode,
  savedCodeCookieOptions,
  type SavedCodeState,
} from "@/lib/conversion/savedCode";
import { findSavedPromotion } from "@/lib/stripe/savedCode";
import { enforceRateLimits, ipRule, isSameOriginRequest } from "@/lib/api/rateLimit";
import { captureServerError } from "@/lib/observability/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RATE_LIMIT = 120;
const RATE_WINDOW_SEC = 15 * 60;
const NO_STORE = { "Cache-Control": "no-store" };

function cleared() {
  const response = NextResponse.json({ saved: null }, { headers: NO_STORE });
  response.cookies.delete(SAVED_CODE_COOKIE);
  return response;
}

export async function GET(request: Request) {
  const stored = (await cookies()).get(SAVED_CODE_COOKIE)?.value;
  if (!stored) return NextResponse.json({ saved: null }, { headers: NO_STORE });
  const code = normalizeSavedCode(stored);
  if (!code) return cleared();

  const limited = await enforceRateLimits([
    ipRule(request, "saved-code", RATE_LIMIT, RATE_WINDOW_SEC),
  ]);
  if (limited) return limited;

  let promotion;
  try {
    promotion = await findSavedPromotion(code);
  } catch (error) {
    await captureServerError(error, "checkout", { step: "saved_code_lookup" });
    return NextResponse.json({ saved: null }, { headers: NO_STORE });
  }
  if (!promotion) return cleared();

  const saved: SavedCodeState = {
    code: promotion.code,
    percentOff: promotion.percentOff,
    expiresAt: promotion.expiresAt?.toISOString() ?? null,
  };
  const response = NextResponse.json({ saved }, { headers: NO_STORE });
  if (promotion.expiresAt) {
    response.cookies.set(
      SAVED_CODE_COOKIE,
      promotion.code,
      savedCodeCookieOptions(promotion.expiresAt)
    );
  }
  return response;
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return cleared();
}
