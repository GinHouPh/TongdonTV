"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, type JSX } from "react";
import { AdminShell } from "@/components/admin-shell";
import { MediaManagerWorkbench } from "@/components/media-manager/media-manager-workbench";
import type { MediaManagerTab } from "@/components/media-manager/media-manager-types";

function resolveTab(param: string | null): MediaManagerTab {
  if (
    param === "tv" ||
    param === "sets" ||
    param === "live" ||
    param === "videos" ||
    param === "persons" ||
    param === "publishing"
  ) {
    return param;
  }
  return "movies";
}

function MediaManagerPageInner(): JSX.Element {
  const searchParams = useSearchParams();
  const initialTab = resolveTab(searchParams?.get("tab") ?? null);

  return (
    <AdminShell
      title="Media Manager"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <section className="mm-shell" data-testid="media-manager-page">
        <header className="mm-page-header" aria-labelledby="media-manager-heading">
          <div>
            <h1 id="media-manager-heading" className="admin-page-title">
              Media Manager
            </h1>
            <p className="admin-page-subtitle">
              Unified catalog cockpit across Movies, TV Shows, Movie Sets, Live TV &amp; EPG,
              Videos &amp; Shorts, Persons, and Publishing.
            </p>
          </div>
        </header>

        <MediaManagerWorkbench initialTab={initialTab} />
      </section>
    </AdminShell>
  );
}

export default function MediaManagerPage(): JSX.Element {
  return (
    <Suspense fallback={<div className="admin-muted-small">Loading Media Manager…</div>}>
      <MediaManagerPageInner />
    </Suspense>
  );
}
