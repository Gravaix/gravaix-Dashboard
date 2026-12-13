"use client";

import { useEffect } from "react";

/** Beim Erscheinen der Bestätigung nach oben scrollen (nach dem Freigeben steht man sonst unten). */
export function NachOben() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  return null;
}
