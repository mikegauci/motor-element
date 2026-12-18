import { recordRateLimitHit } from "./rateLimit";
import { sendAdminAlert } from "@/lib/email/sendAdminAlert";

export function positiveLimit(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 && n <= 2147483647 ? n : fallback;
}

// Reserve before starting paid work. Use an upper estimate per call, including retries.
export async function reserve(kind: "ai" | "upload") {
  const day = new Date().toISOString().slice(0, 10);
  const limit = kind === "ai"
    ? Math.floor(positiveLimit(process.env.AI_DAILY_CENTS, 5000) / positiveLimit(process.env.AI_CALL_CENTS, 20))
    : positiveLimit(process.env.DAILY_UPLOADS, 1000);
  const { ok, hits } = await recordRateLimitHit({key: "budget:" + kind + ":" + day, limit, windowSec: 172800});
  if (hits > 0 && (hits === Math.ceil(limit * 0.8) || hits === limit + 1)) {
    await sendAdminAlert({subject: kind + " daily capacity " + (ok ? "at 80%" : "exhausted"),
      lines: [["Day (UTC)",day],["Requests",hits],["Limit",limit]]}).catch(() => false);
  }
  return ok ? null : Response.json({ error: "Daily capacity unavailable. Please try again later." }, { status: 503 });
}
