"use client";

type Widget = {
  render: (node: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
let pending: Promise<Widget> | undefined;
function loadWidget() {
  if (!pending) pending = new Promise<Widget>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.onload = () => {
      const widget = (window as Window & { turnstile?: Widget }).turnstile;
      if (widget) resolve(widget);
      else reject(new Error("Security check unavailable."));
    };
    script.onerror = () => { pending = undefined; reject(new Error("Security check unavailable.")); };
    document.head.append(script);
  });
  return pending;
}

async function verify(action: string) {
  const widget = await loadWidget();
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Security check");
  document.body.append(dialog);
  dialog.showModal();
  let id = "";
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () => reject(new Error("Security check incomplete. Please try again."));
      dialog.oncancel = fail;
      timeout = setTimeout(fail, 120000);
      id = widget.render(dialog, { sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY, action,
        callback: resolve, "error-callback": fail, "expired-callback": fail });
    });
  } finally {
    clearTimeout(timeout);
    if (id) widget.remove(id);
    dialog.remove();
  }
}

export async function checkedFetch(url: string, init: RequestInit) {
  const res = await fetch(url, init);
  if (res.status !== 403 || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
      (await res.clone().json().catch(() => null))?.code !== "CHALLENGE_REQUIRED") return res;
  const headers = new Headers(init.headers);
  headers.set("x-turnstile-token", await verify(url === "/api/generate" ? "generate" : "direct-upload"));
  return fetch(url, { ...init, headers });
}
