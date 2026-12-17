"use client";

import { useEffect, useState } from "react";
import type { SavedCodeState } from "@/lib/conversion/savedCode";

let pending: Promise<SavedCodeState | null> | null = null;

function loadSavedCode() {
  pending ??= fetch("/api/saved-code", { cache: "no-store" })
    .then((response) => (response.ok ? response.json() : { saved: null }))
    .then((result: { saved?: SavedCodeState | null }) => result.saved ?? null)
    .catch(() => null);
  return pending;
}

export function forgetSavedCode() {
  pending = Promise.resolve(null);
  return fetch("/api/saved-code", { method: "DELETE" }).catch(() => undefined);
}

export function useSavedCode() {
  const [saved, setSaved] = useState<SavedCodeState | null>(null);

  useEffect(() => {
    let live = true;
    loadSavedCode().then((result) => {
      if (live) setSaved(result);
    });
    return () => {
      live = false;
    };
  }, []);

  return saved;
}
