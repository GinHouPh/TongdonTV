"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ContinueWatchingItemDto,
  ExperienceBootstrapDto,
  ExperienceSectionDto,
  TitleSummaryDto,
} from "@tongdontv/react-shared-models";
import {
  CoverCard,
  MediaRail,
  TitleCard,
  Toast,
  ViewModeToggle,
  type StudioViewMode,
} from "@tongdontv/react-design-system";
import { createBrowserApiClient } from "@/lib/api";
import {
  buildDesktopFallbackSections,
  desktopPageIsLinked,
  desktopTargetCacheKey,
  parseDesktopPageTarget,
} from "@/lib/desktop-experience";
import { DesktopShell } from "@/components/desktop-shell";
import { ExperienceSectionRenderer } from "@/components/experience-renderer";
import type { DesktopSectionMapEntry } from "@/components/desktop-section-map";
import { useSessionStore } from "@/stores/session-store";

const bootstrapCache = new Map<string, ExperienceBootstrapDto>();

function isFullBleedBannerType(type?: string): boolean {
  return (
    type === "main_banner" ||
    type === "hero_banner" ||
    type === "simple_banner" ||
    type === "promo_banner"
  );
}

export interface DesktopPageClientProps {
  rawSlug: string;
  region?: string;
}

export function DesktopPageClient({ rawSlug, region }: DesktopPageClientProps): JSX.Element {
  const accessToken = useSessionStore((s) => s.accessToken);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);

  const target = useMemo(() => {
    const parsed = parseDesktopPageTarget(rawSlug);
    if (region && !parsed.query.region) {
      return { ...parsed, query: { ...parsed.query, region } };
    }
    return parsed;
  }, [rawSlug, region]);

  const cacheKey = useMemo(() => desktopTargetCacheKey(target), [target]);
  const [bootstrap, setBootstrap] = useState<ExperienceBootstrapDto | null>(
    () => bootstrapCache.get(target.pageSlug) ?? null,
  );
  const [catalog, setCatalog] = useState<TitleSummaryDto[]>([]);
  const [continueWatching, setContinueWatching] = useState<ContinueWatchingItemDto[]>([]);
  const [loading, setLoading] = useState(!bootstrapCache.has(target.pageSlug));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<StudioViewMode>("thumbnail");
  const requestSeqRef = useRef(0);

  useEffect(() => {
    const seq = ++requestSeqRef.current;
    const cached = bootstrapCache.get(target.pageSlug) ?? null;
    if (cached) {
      setBootstrap(cached);
    }

    const client = createBrowserApiClient();
    Promise.all([
      client
        .getExperienceBootstrap({
          pageSlug: target.pageSlug,
          platform: "web",
          ...(activeProfileId ? { profileId: activeProfileId } : {}),
        })
        .catch(async () => {
          const home = await client
            .getHomeExperience({
              platform: "web",
              ...(activeProfileId ? { profileId: activeProfileId } : {}),
            })
            .catch(() => null);
          if (!home) return null;
          return {
            platform: "web",
            pageSlug: target.pageSlug,
            page: home,
            navigation: { platform: "web", status: "published" as const, version: 1, items: [] },
            appearance: {
              platform: "web",
              status: "published" as const,
              version: 1,
              theme: { presetName: "crimson", accentColor: "#e11d48", surfaceMode: "dark" as const, bannerText: "" },
              popups: [],
            },
          } satisfies ExperienceBootstrapDto;
        }),
      client.listCatalogTitles({ page: 1, limit: 50 }).catch(() => ({ data: [] as TitleSummaryDto[] })),
      accessToken && activeProfileId
        ? client.listContinueWatching(activeProfileId).catch(() => ({ data: [] as ContinueWatchingItemDto[] }))
        : Promise.resolve({ data: [] as ContinueWatchingItemDto[] }),
    ])
      .then(([rawBootRes, catRes, cwRes]) => {
        if (seq !== requestSeqRef.current) return;
        const bootRes: ExperienceBootstrapDto | null =
          rawBootRes && !("page" in rawBootRes) && "rails" in rawBootRes
            ? {
                platform: "web",
                pageSlug: target.pageSlug,
                page: rawBootRes as unknown as ExperienceBootstrapDto["page"],
                navigation: { platform: "web", status: "published", version: 1, items: [] },
                appearance: {
                  platform: "web",
                  status: "published",
                  version: 1,
                  theme: { presetName: "crimson", accentColor: "#e11d48", surfaceMode: "dark", bannerText: "" },
                  popups: [],
                },
              }
            : rawBootRes;
        if (bootRes) {
          bootstrapCache.set(target.pageSlug, bootRes);
          setBootstrap(bootRes);
        }
        setCatalog(catRes.data);
        setContinueWatching(cwRes.data);
        setErrorMessage(null);
      })
      .catch((err) => {
        if (seq !== requestSeqRef.current) return;
        setErrorMessage(
          err instanceof ApiClientError ? err.message : "Unable to load experience at this time.",
        );
      })
      .finally(() => {
        if (seq === requestSeqRef.current) setLoading(false);
      });
  }, [cacheKey, target.pageSlug, accessToken, activeProfileId]);

  const linked = desktopPageIsLinked(bootstrap);
  const authoredSections = bootstrap?.page?.sections ?? [];
  const legacyRails = bootstrap?.page?.rails ?? [];
  const effectiveSections: ExperienceSectionDto[] = useMemo(() => {
    if (linked) {
      // Linked pages are authoritative even when 0 sections are authored (CR-046).
      return authoredSections;
    }
    if (authoredSections.length > 0) return authoredSections;
    if (legacyRails.length > 0) {
      return legacyRails.map((rail) => ({
        id: rail.id,
        type: "collection_rail" as const,
        title: rail.title,
        items: rail.items,
      }));
    }
    return buildDesktopFallbackSections(target, catalog, continueWatching);
  }, [linked, authoredSections, legacyRails, target, catalog, continueWatching]);

  const sectionEntries: DesktopSectionMapEntry[] = useMemo(
    () =>
      effectiveSections.map((s) => ({
        id: s.id,
        title: s.title || s.headline || s.type,
        type: s.type,
      })),
    [effectiveSections],
  );

  const fullBleedLead = isFullBleedBannerType(effectiveSections[0]?.type);

  return (
    <DesktopShell
      bootstrap={bootstrap}
      activePageSlug={target.pageSlug}
      sectionEntries={sectionEntries}
      fullBleedLead={fullBleedLead}
    >
      <div className="studio-backdrop" style={{ display: "grid", gap: "20px", minHeight: "70vh" }}>
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        {linked && effectiveSections.length === 0 && !loading ? (
          <div
            data-testid="desktop-linked-blank-page"
            style={{ padding: "80px 32px", textAlign: "center", opacity: 0.7 }}
          >
            This page is published with no sections yet.
          </div>
        ) : null}

        {effectiveSections.map((section, idx) => (
          <div key={section.id} id={`desktop-section-${section.id}`}>
            <ExperienceSectionRenderer section={section} fillViewport={idx === 0 && isFullBleedBannerType(section.type)} />
          </div>
        ))}

        {!linked && authoredSections.length === 0 && continueWatching.length > 0 ? (
          <div style={{ padding: "0 32px", display: "grid", gap: "12px" }}>
            <MediaRail
              title="Continue Watching"
              state="populated"
              items={continueWatching}
              renderItem={(entry) => (
                <div key={entry.title.id} style={{ display: "grid", gap: "8px" }}>
                  <TitleCard title={entry.title} />
                  <Link href={`/watch/${entry.title.id}`}>
                    Resume {entry.title.title} ({Math.floor(entry.positionSeconds)}s)
                  </Link>
                </div>
              )}
            />
          </div>
        ) : null}

        {!linked && authoredSections.length === 0 && legacyRails.length > 0 ? (
          <div style={{ padding: "0 32px", display: "grid", gap: "20px" }}>
            {legacyRails.map((rail) => (
              <MediaRail
                key={rail.id}
                title={rail.title}
                state="populated"
                items={rail.items}
                renderItem={(title) => <TitleCard key={title.id} title={title} />}
              />
            ))}
          </div>
        ) : null}

        {!linked && catalog.length > 0 ? (
          <section style={{ padding: "0 32px 32px", display: "grid", gap: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>Catalog Releases</h2>
              <ViewModeToggle value={viewMode} onChange={setViewMode} />
            </div>
            {viewMode === "list" ? (
              <MediaRail
                title="All Titles"
                state="populated"
                items={catalog}
                renderItem={(title) => <TitleCard key={title.id} title={title} />}
              />
            ) : (
              <div
                data-testid="browse-cover-grid"
                className={viewMode === "grid" ? "studio-grid-landscape" : "studio-grid-portrait"}
              >
                {catalog.map((title) => (
                  <Link key={title.id} href={`/title/${title.slug}`} style={{ textDecoration: "none" }}>
                    <CoverCard
                      seed={title.id}
                      title={title.title}
                      orientation={viewMode === "grid" ? "landscape" : "portrait"}
                      topLeftBadge={title.type}
                      subtitle={title.maturityRating}
                    />
                  </Link>
                ))}
              </div>
            )}
          </section>
        ) : null}
      </div>
    </DesktopShell>
  );
}
