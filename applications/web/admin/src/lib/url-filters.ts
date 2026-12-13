"use client";

import { useCallback, useState } from "react";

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

  const setFilters = useCallback(
    (next: T) => {
      setFiltersState(next);
      writeUrlFilterParams(next, defaults);
    },
    [defaults],
  );

  const setFilter = useCallback(
    <K extends keyof T>(key: K, value: T[K]) => {
      setFiltersState((prev) => {
        const next = { ...prev, [key]: value };
        writeUrlFilterParams(next, defaults);
        return next;
      });
    },
    [defaults],
  );

  const resetFilters = useCallback(() => {
    const clean = { ...defaults };
    setFiltersState(clean);
    writeUrlFilterParams(clean, defaults);
  }, [defaults]);

  return { filters, setFilter, setFilters, resetFilters };
}
