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
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    createBrowserApiClient()
      .getCatalogTitle(slug, activeProfileId ?? undefined)
      .then((res) => {
        if (active) setTitle(res.data);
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
        </>
      ) : null}
    </main>
  );
}
