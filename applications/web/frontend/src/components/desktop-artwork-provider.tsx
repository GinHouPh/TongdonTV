"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type JSX,
  type ReactNode,
} from "react";
import { createBrowserApiClient } from "@/lib/api";
import {
  extractDesktopTitleExtras,
  type DesktopTitleExtras,
} from "@/lib/desktop-artwork";

export interface DesktopArtworkContextValue {
  extrasBySlug: Record<string, DesktopTitleExtras>;
  ensureSlugs: (slugs: string[]) => void;
}

const DesktopArtworkContext = createContext<DesktopArtworkContextValue>({
  extrasBySlug: {},
  ensureSlugs: () => {},
});

const EMPTY_EXTRAS: DesktopTitleExtras = {
  artwork: {},
  genres: [],
  spokenLanguages: [],
  productionCountries: [],
  productionCompanies: [],
  relatedTitleIds: [],
  castMembers: [],
  crewMembers: [],
};

export function DesktopArtworkProvider({ children }: { children: ReactNode }): JSX.Element {
  const [extrasBySlug, setExtrasBySlug] = useState<Record<string, DesktopTitleExtras>>({});
  const cachedRef = useRef<Set<string>>(new Set());
  const pendingRef = useRef<Set<string>>(new Set());

  const ensureSlugs = useCallback((slugs: string[]) => {
    const needed: string[] = [];
    for (const raw of slugs) {
      const key = raw.trim().toLowerCase();
      if (!key || cachedRef.current.has(key) || pendingRef.current.has(key)) continue;
      pendingRef.current.add(key);
      needed.push(key);
    }
    if (needed.length === 0) return;

    const client = createBrowserApiClient();
    const runBatches = async () => {
      for (let i = 0; i < needed.length; i += 6) {
        const batch = needed.slice(i, i + 6);
        const results = await Promise.all(
          batch.map(async (slug) => {
            try {
              const res = await client.getCatalogTitle(slug);
              return [slug, extractDesktopTitleExtras(res.data)] as const;
            } catch {
              return [slug, EMPTY_EXTRAS] as const;
            }
          }),
        );
        setExtrasBySlug((prev) => {
          const next = { ...prev };
          for (const [slug, extras] of results) {
            cachedRef.current.add(slug);
            pendingRef.current.delete(slug);
            next[slug] = extras;
          }
          return next;
        });
      }
    };
    void runBatches();
  }, []);

  return (
    <DesktopArtworkContext.Provider value={{ extrasBySlug, ensureSlugs }}>
      {children}
    </DesktopArtworkContext.Provider>
  );
}

export function useDesktopArtwork(slugs?: string[]): DesktopArtworkContextValue {
  const ctx = useContext(DesktopArtworkContext);
  const key = (slugs ?? []).join("|");
  useEffect(() => {
    if (key) {
      ctx.ensureSlugs(key.split("|"));
    }
  }, [key, ctx]);
  return ctx;
}
