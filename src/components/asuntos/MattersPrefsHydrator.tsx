"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  readMattersScopePref,
  readMattersViewPref,
} from "@/lib/matters-view-pref";

/** Aplica preferencias localStorage a la URL si faltan vista/alcance. */
export function MattersPrefsHydrator() {
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    const next = new URLSearchParams(params.toString());
    let changed = false;
    if (!params.get("vista")) {
      const pref = readMattersViewPref();
      if (pref) {
        next.set("vista", pref);
        changed = true;
      }
    }
    if (!params.get("alcance")) {
      const pref = readMattersScopePref();
      if (pref) {
        next.set("alcance", pref);
        changed = true;
      }
    }
    if (changed) {
      router.replace(`/asuntos?${next.toString()}`);
    }
  }, [params, router]);

  return null;
}
