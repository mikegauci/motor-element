import { ipRule, peekRateLimit } from "./rateLimit";

export async function challenge(request: Request, action: "generate" | "direct-upload") {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return null;
  const count = await peekRateLimit(ipRule(request, action, 1, 600).key);
  const threshold = action === "generate" ? 3 : 15;
  if (count < threshold) return null;
  const token = request.headers.get("x-turnstile-token");
  if (token && token.length <= 2048) {
    try {
      const result = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST", body: new URLSearchParams({ secret, response: token }),
        signal: AbortSignal.timeout(8000),
      });
      const data = await result.json();
      if (result.ok && data.success === true && data.action === action &&
          data.hostname === new URL(request.url).hostname) return null;
    } catch { /* Treat an unavailable verifier as an unverified request. */ }
  }
  return Response.json({code:"CHALLENGE_REQUIRED", error:"Please complete the security check."}, {status:403});
}
