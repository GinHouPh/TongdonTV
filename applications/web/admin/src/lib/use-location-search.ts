"use client";

import { useSyncExternalStore } from "react";

/**
 * CR-043: reactive `window.location.search` for client components such as the
 * AdminShell. Next's App Router `useSearchParams()` is not mocked consistently
 * by page tests, and the shell needs to react to query-only navigation
 * (`?from=`, `?library=`) as well as full pathname changes. We subscribe to
 * patched History API calls plus popstate/hashchange and read the live URL.
 */
type Listener = () => void;

const listeners = new Set<Listener>();
let historyPatched = false;
let notifyScheduled = false;

function notify(): void {
  for (const listener of Array.from(listeners)) listener();
}

function scheduleNotify(): void {
  if (notifyScheduled) return;
  notifyScheduled = true;
  queueMicrotask(() => {
    notifyScheduled = false;
    notify();
  });
}

function patchHistory(): void {
  if (typeof window === "undefined" || historyPatched) return;
  historyPatched = true;

  const history = window.history;
  const originalPushState = history.pushState.bind(history);
  const originalReplaceState = history.replaceState.bind(history);

  history.pushState = function patchedPushState(
    data: unknown,
    unused: string,
    url?: string | URL | null,
  ): void {
    originalPushState(data, unused, url);
    scheduleNotify();
  };
  history.replaceState = function patchedReplaceState(
    data: unknown,
    unused: string,
    url?: string | URL | null,
  ): void {
    originalReplaceState(data, unused, url);
    scheduleNotify();
  };

  window.addEventListener("popstate", scheduleNotify);
  window.addEventListener("hashchange", scheduleNotify);
}

function subscribe(callback: Listener): () => void {
  patchHistory();
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function getSnapshot(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function getServerSnapshot(): string {
  return "";
}

export function useLocationSearch(): string {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
