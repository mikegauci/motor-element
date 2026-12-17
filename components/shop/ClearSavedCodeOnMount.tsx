"use client";

import { useEffect } from "react";
import { forgetSavedCode } from "@/hooks/useSavedCode";

export function ClearSavedCodeOnMount() {
  useEffect(() => {
    forgetSavedCode();
  }, []);

  return null;
}
