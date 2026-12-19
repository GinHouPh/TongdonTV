"use client";

import Link from "next/link";
import { useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ContinueWatchingItemDto,
  HomeExperienceDto,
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
import { ConsumerNav } from "@/components/consumer-nav";
import { ExperienceSectionRenderer } from "@/components/experience-renderer";
import { createBrowserApiClient } from "@/lib/api";
import { resolveHeroSection } from "@/lib/experience-sections";
import { useSessionStore } from "@/stores/session-store";

export default function BrowsePage(): JSX.Element {
  const accessToken = useSessionStore((s) => s.accessToken);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);

  const [experience, setExperience] = useState<HomeExperienceDto>({ hero: null, rails: [] });
  const [catalog, setCatalog] = useState<TitleSummaryDto[]>([]);
  const [continueWatching, setContinueWatching] = useState<ContinueWatchingItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<StudioViewMode>("thumbnail");

  useEffect(() => {
    let active = true;
    const client = createBrowserApiClient();
    Promise.all([
      client.getHomeExperience({
        platform: "web",
        ...(activeProfileId ? { profileId: activeProfileId } : {}),
      }),
      client.listCatalogTitles({ page: 1, limit: 20 }),
      accessToken && activeProfileId
        ? client.listContinueWatching(activeProfileId).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
    ])
      .then(([homeRes, catRes, cwRes]) => {
        if (!active) return;
        setExperience(homeRes);
        setCatalog(catRes.data);
        setContinueWatching(cwRes.data);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiClientError ? err.message : "Unable to load catalog at this time.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken, activeProfileId]);

  const heroSection = resolveHeroSection(experience);
  const orderedSections = experience.sections ?? [];

  return (
    <main className="studio-backdrop" style={{ display: "grid", gap: "20px" }}>
      <ConsumerNav />
      {heroSection ? <ExperienceSectionRenderer section={heroSection} fillViewport /> : null}
      {orderedSections.map((section) =>
        section.id === heroSection?.id ? null : (
          <ExperienceSectionRenderer key={section.id} section={section} />
        ),
      )}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
        <h1 style={{ margin: 0 }}>Browse Catalog</h1>
        <ViewModeToggle value={viewMode} onChange={setViewMode} />
      </div>

      {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

      {continueWatching.length > 0 ? (
        viewMode === "list" ? (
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
        ) : (
          <section aria-label="Continue Watching" style={{ display: "grid", gap: "12px" }}>
            <h2>Continue Watching</h2>
            <div
              data-testid="browse-cover-grid"
              className={viewMode === "grid" ? "studio-grid-landscape" : "studio-grid-portrait"}
            >
              {continueWatching.map((entry) => (
                <div key={entry.title.id} style={{ display: "grid", gap: "8px" }}>
                  <CoverCard
                    seed={entry.title.id}
                    title={entry.title.title}
                    orientation={viewMode === "grid" ? "landscape" : "portrait"}
                    topLeftBadge={entry.title.type}
                    subtitle={entry.title.maturityRating}
                    caption={`${Math.floor(entry.positionSeconds)}s`}
                  />
                  <Link href={`/watch/${entry.title.id}`}>
                    Resume {entry.title.title} ({Math.floor(entry.positionSeconds)}s)
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )
      ) : null}

      {experience.rails.map((rail) =>
        viewMode === "list" ? (
          <MediaRail
            key={rail.id}
            title={rail.title}
            state={rail.items.length > 0 ? "populated" : "empty"}
            items={rail.items}
            renderItem={(item) => (
              <div key={item.id} style={{ display: "grid", gap: "8px" }}>
                <TitleCard title={item} />
                <Link href={`/title/${item.slug}`}>{item.title}</Link>
              </div>
            )}
          />
        ) : (
          <section key={rail.id} aria-label={rail.title} style={{ display: "grid", gap: "12px" }}>
            <h2>{rail.title}</h2>
            {rail.items.length > 0 ? (
              <div
                data-testid="browse-cover-grid"
                className={viewMode === "grid" ? "studio-grid-landscape" : "studio-grid-portrait"}
              >
                {rail.items.map((item) => (
                  <div key={item.id} style={{ display: "grid", gap: "8px" }}>
                    <CoverCard
                      seed={item.id}
                      title={item.title}
                      orientation={viewMode === "grid" ? "landscape" : "portrait"}
                      topLeftBadge={item.type}
                      subtitle={item.maturityRating}
                    />
                    <Link href={`/title/${item.slug}`}>{item.title}</Link>
                  </div>
                ))}
              </div>
            ) : (
              <p>No titles in this rail yet.</p>
            )}
          </section>
        ),
      )}

      {viewMode === "list" ? (
        <MediaRail
          title="Catalog Releases"
          state={loading ? "loading" : catalog.length > 0 ? "populated" : "empty"}
          items={catalog}
          emptyMessage="No published titles in this territory yet."
          renderItem={(item) => (
            <div key={item.id} style={{ display: "grid", gap: "8px" }}>
              <TitleCard title={item} />
              <Link href={`/title/${item.slug}`}>Details for {item.title}</Link>
            </div>
          )}
        />
      ) : (
        <section aria-label="Catalog Releases" style={{ display: "grid", gap: "12px" }}>
          <h2>Catalog Releases</h2>
          {loading ? (
            <p>Loading catalog releases…</p>
          ) : catalog.length > 0 ? (
            <div
              data-testid="browse-cover-grid"
              className={viewMode === "grid" ? "studio-grid-landscape" : "studio-grid-portrait"}
            >
              {catalog.map((item) => (
                <div key={item.id} style={{ display: "grid", gap: "8px" }}>
                  <CoverCard
                    seed={item.id}
                    title={item.title}
                    orientation={viewMode === "grid" ? "landscape" : "portrait"}
                    topLeftBadge={item.type}
                    subtitle={item.maturityRating}
                  />
                  <Link href={`/title/${item.slug}`}>Details for {item.title}</Link>
                </div>
              ))}
            </div>
          ) : (
            <p>No published titles in this territory yet.</p>
          )}
        </section>
      )}
    </main>
  );
}
