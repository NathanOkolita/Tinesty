"use client";

import { useLocalProfiles } from "@/components/LocalProfiles";
import { importCompatibilityStorage } from "@/lib/nativeDatabase";
import { useEffect } from "react";

export function DatabaseBootstrap() {
  const { ready } = useLocalProfiles();

  useEffect(() => {
    if (!ready) return;
    void importCompatibilityStorage(window.localStorage).catch((error: unknown) => {
      console.error("Unable to import Tinesty preferences and local profiles", error);
    });
  }, [ready]);
  return null;
}
