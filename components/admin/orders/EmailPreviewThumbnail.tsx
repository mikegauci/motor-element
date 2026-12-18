"use client";

import { useState } from "react";
import { Modal } from "@/components/admin/ui/Modal";

const EMAIL_WIDTH = 600;
const THUMB_SCALE = 0.24;
const THUMB_HEIGHT = 200;

export function EmailPreviewThumbnail({
  subject,
  html,
  label,
}: {
  subject: string;
  html: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const title = `${label.charAt(0).toUpperCase()}${label.slice(1)} email`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Preview ${label} email`}
        className="group relative block shrink-0 overflow-hidden border border-border bg-white transition-colors hover:border-ignition focus-visible:border-ignition focus-visible:outline-none"
        style={{ width: EMAIL_WIDTH * THUMB_SCALE, height: THUMB_HEIGHT }}
      >
        <iframe
          title={`${label} thumbnail`}
          srcDoc={html}
          sandbox=""
          tabIndex={-1}
          aria-hidden
          className="pointer-events-none origin-top-left border-0"
          style={{
            width: EMAIL_WIDTH,
            height: THUMB_HEIGHT / THUMB_SCALE,
            transform: `scale(${THUMB_SCALE})`,
          }}
        />
        <span className="absolute inset-x-0 bottom-0 bg-obsidian/85 py-1 text-center font-sub text-[10px] font-bold uppercase tracking-widest text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          View email
        </span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} description={subject} size="xl">
        <iframe
          title={`${label} preview`}
          srcDoc={html}
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          className="h-[70vh] w-full border border-border bg-white"
        />
        <p className="mt-3 font-body text-xs text-muted">
          Rendered from the order as it is now. It can differ slightly from the copy that was sent.
        </p>
      </Modal>
    </>
  );
}
