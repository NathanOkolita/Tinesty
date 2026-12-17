"use client";

import { useEffect, useRef } from "react";
import type { LocalCareerResult } from "@/lib/localCareer";
import { recordLocalCareerResult } from "@/lib/localCareerRepository";

export function useLocalCareerResult(profileId: string, result: LocalCareerResult | null) {
  const pending = useRef(new Set<string>());
  useEffect(() => {
    if (!result || profileId === "guest" || pending.current.has(result.completionKey)) return;
    pending.current.add(result.completionKey);
    void recordLocalCareerResult(profileId, result).catch((error) => {
      pending.current.delete(result.completionKey);
      console.error("Unable to record local career result", error);
    });
  }, [profileId, result]);
}

export function useLocalCareerResults(results: readonly Readonly<{ profileId: string; result: LocalCareerResult }>[] | null) {
  const pending = useRef(new Set<string>());
  useEffect(() => {
    if (!results) return;
    for (const { profileId, result } of results) {
      const key = `${profileId}:${result.gameId}:${result.completionKey}`;
      if (profileId === "guest" || pending.current.has(key)) continue;
      pending.current.add(key);
      void recordLocalCareerResult(profileId, result).catch((error) => {
        pending.current.delete(key);
        console.error("Unable to record local career result", error);
      });
    }
  }, [results]);
}
