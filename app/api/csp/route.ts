import { readBodyWithLimit } from "@/lib/api/imageInput";

export async function POST(request: Request) {
  // Never log report URLs, user input, script samples or query parameters.
  if (request.headers.get("content-type")?.startsWith("application/csp-report")) {
    const body = await readBodyWithLimit(request, 4096);
    if (body && Math.random() < 0.01) {
      try {
        const directive = JSON.parse(body.toString())["csp-report"]?.["effective-directive"];
        if (typeof directive === "string" && /^[a-z-]{3,32}$/.test(directive)) console.info("[csp]", directive);
      } catch { /* malformed report */ }
    }
  }
  return new Response(null, { status: 204 });
}
