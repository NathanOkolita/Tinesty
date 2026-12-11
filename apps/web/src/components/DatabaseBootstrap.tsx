"use client";

import { prepareTinestyDatabase } from "@/lib/nativeDatabase";
import { useEffect } from "react";

export function DatabaseBootstrap() {
  useEffect(() => {
    void prepareTinestyDatabase().catch((error: unknown) => {
      console.error("Unable to prepare the Tinesty local database", error);
    });
  }, []);
  return null;
}
