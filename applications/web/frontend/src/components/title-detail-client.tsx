"use client";

import Link from "next/link";
import { useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleDetailDto } from "@tongdontv/react-shared-models";
import { Card, Skeleton, Toast } from "@tongdontv/react-design-system";
import { ConsumerNav } from "@/components/consumer-nav";
import { createBrowserApiClient } from "@/lib/api";
import { useSessionStore } from "@/stores/session-store";

export interface TitleDetailClientProps {
  slug: string;
}

export function TitleDetailClient({ slug }: TitleDetailClientProps): JSX.Element {
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const [title, setTitle] = useState<TitleDetailDto | null>(null);
  const [selectedSeasonId, setSelectedSeasonId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    createBrowserApiClient()
      .getCatalogTitle(slug, activeProfileId ?? undefined)
      .then((res) => {
        if (active) {
          setTitle(res.data);
          const firstSeason = res.data.seasons?.[0];
          setSelectedSeasonId(firstSeason ? firstSeason.id : null);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof ApiClientError ? err.message : "Unable to load title details.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, activeProfileId]);

  return (
    <main style={{ display: "grid", gap: "20px" }}>
      <ConsumerNav />
      {loading ? (
        <Skeleton height={160} label="Loading title details" />
      ) : errorMessage ? (
        <>
          <h1>Title Unavailable</h1>
          <Toast tone="danger" message={errorMessage} />
        </>
      ) : title ? (
        <>
          <h1>{title.title}</h1>
          <Card title="Title Overview">
            <p>
              {title.type} · Rated {title.maturityRating}
            </p>
            {title.synopsis ? <p>{title.synopsis}</p> : null}
            <div style={{ display: "flex", gap: "16px", marginTop: "12px", flexWrap: "wrap" }}>
              <Link href={`/watch/${title.id}`}>Watch Now</Link>
              <Link href="/plans">Subscribe or View Plans</Link>
            </div>
          </Card>
          {title.type === "series" && title.seasons && title.seasons.length > 0 ? (
            <Card title="Seasons & Episodes" data-testid="consumer-seasons-episodes">
              <div style={{ display: "grid", gap: "12px" }}>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }} role="tablist" aria-label="Seasons">
                  {title.seasons.map((season, idx) => {
                    const active = (selectedSeasonId ?? title.seasons?.[0]?.id) === season.id;
                    const sNum = season.seasonNumber ?? season.metadata?.seasonNumber ?? idx + 1;
                    return (
                      <button
                        key={season.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedSeasonId(season.id)}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "9999px",
                          border: "1px solid var(--border, #333)",
                          background: active ? "var(--accent, #e11d48)" : "transparent",
                          color: "inherit",
                          cursor: "pointer",
                        }}
                      >
                        Season {sNum}
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const activeSeason =
                    title.seasons.find((s) => s.id === selectedSeasonId) ?? title.seasons[0];
                  const episodes = activeSeason?.episodes ?? [];
                  if (episodes.length === 0) {
                    return <p>No published episodes in this season yet.</p>;
                  }
                  return (
                    <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "10px" }}>
                      {episodes.map((ep, idx) => {
                        const eNum = ep.episodeNumber ?? ep.metadata?.episodeNumber ?? idx + 1;
                        return (
                          <li
                            key={ep.id}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "12px",
                              padding: "10px 12px",
                              border: "1px solid var(--border, #2a2a32)",
                              borderRadius: "8px",
                            }}
                          >
                            <div>
                              <strong>
                                E{eNum}: {ep.title}
                              </strong>
                              {ep.metadata?.runtimeMinutes ? (
                                <span> · {ep.metadata.runtimeMinutes}m</span>
                              ) : null}
                              {ep.synopsis ? <p style={{ margin: "4px 0 0" }}>{ep.synopsis}</p> : null}
                            </div>
                            <Link href={`/watch/${ep.id}`}>Watch</Link>
                          </li>
                        );
                      })}
                    </ul>
                  );
                })()}
              </div>
            </Card>
          ) : null}
        </>
      ) : null}
    </main>
  );
}
