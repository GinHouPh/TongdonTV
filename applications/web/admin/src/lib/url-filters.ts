"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type FilterRecord = Record<string, string>;

export function readUrlFilterParams<T extends FilterRecord>(defaults: T): T {
  if (typeof window === "undefined") {
    return { ...defaults };
  }
  const params = new URLSearchParams(window.location.search);
  const next = { ...defaults };
  for (const key of Object.keys(defaults) as Array<keyof T>) {
    const val = params.get(String(key));
    if (val !== null) {
      next[key] = val as T[keyof T];
    }
  }
  return next;
}

export function writeUrlFilterParams<T extends FilterRecord>(values: T, defaults: T): void {
  if (typeof window === "undefined") {
    return;
  }
  const params = new URLSearchParams(window.location.search);
  for (const key of Object.keys(defaults) as Array<keyof T>) {
    const raw = values[key];
    const def = defaults[key];
    if (!raw || raw === def) {
      params.delete(String(key));
    } else {
      params.set(String(key), raw);
    }
  }
  const qs = params.toString();
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
  window.history.replaceState(null, "", nextUrl);
}

export function useBookmarkableFilters<T extends FilterRecord>(
  defaults: T,
): {
  filters: T;
  setFilter: <K extends keyof T>(key: K, value: T[K]) => void;
  setFilters: (updater: T) => void;
  resetFilters: () => void;
} {
  const [filters, setFiltersState] = useState<T>(() => readUrlFilterParams(defaults));
  const pendingUrlSyncRef = useRef(false);

  useEffect(() => {
    if (!pendingUrlSyncRef.current) return;
    pendingUrlSyncRef.current = false;
    writeUrlFilterParams(filters, defaults);
  }, [filters, defaults]);

  const setFilters = useCallback((next: T) => {
    pendingUrlSyncRef.current = true;
    setFiltersState(next);
  }, []);

  const setFilter = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    pendingUrlSyncRef.current = true;
    setFiltersState((prev) => ({ ...prev, [key]: value }));
  }, []);

  const resetFilters = useCallback(() => {
    pendingUrlSyncRef.current = true;
    setFiltersState({ ...defaults });
  }, [defaults]);

  return { filters, setFilter, setFilters, resetFilters };
}
