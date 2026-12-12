"use client";

import Link from "next/link";
import { useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ContinueWatchingItemDto,
  HomeExperienceDto,
  TitleSummaryDto,
} from "@tongdontv/react-shared-models";
import { MediaRail, TitleCard, Toast } from "@tongdontv/react-design-system";
import { ConsumerNav } from "@/components/consumer-nav";
import { createBrowserApiClient } from "@/lib/api";
import { useSessionStore } from "@/stores/session-store";

export default function BrowsePage(): JSX.Element {
  const accessToken = useSessionStore((s) => s.accessToken);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);

  const [experience, setExperience] = useState<HomeExperienceDto>({ hero: null, rails: [] });
  const [catalog, setCatalog] = useState<TitleSummaryDto[]>([]);
  const [continueWatching, setContinueWatching] = useState<ContinueWatchingItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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

  return (
    <main style={{ display: "grid", gap: "20px" }}>
      <ConsumerNav />
      <h1>Browse Catalog</h1>

      {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

      {continueWatching.length > 0 ? (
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
      ) : null}

      {experience.rails.map((rail) => (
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
      ))}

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
    </main>
  );
}
