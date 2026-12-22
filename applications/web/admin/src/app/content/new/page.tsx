"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type JSX } from "react";
import { AdminShell } from "@/components/admin-shell";
import { CreateTitleForm } from "@/components/import/create-title-form";
import { LiveTvCreateScreen } from "@/components/live-tv/live-tv-create-screen";
import { MEDIA_LIBRARIES, type MediaLibraryConfig } from "@/lib/content-helpers";

/**
 * Dedicated "create a draft by hand" page for the Content Studio libraries.
 * Reached from "+ New Title"/"+ New Draft" and each library's Create nav
 * entry. The library is chosen by ?library=movies|tv|live|videos|shorts
 * (default Movies) so every library keeps its own scoped create options;
 * legacy ?section=create deep-links redirect here (see ../page.tsx).
 */
function resolveLibrary(param: string | null | undefined): MediaLibraryConfig {
  return MEDIA_LIBRARIES.find((l) => l.id === param) ?? MEDIA_LIBRARIES[0]!;
}

function NewTitlePageInner(): JSX.Element {
  const searchParams = useSearchParams();
  const library = resolveLibrary(searchParams?.get("library"));

  // CR-042: Live TV uses the dedicated Create Channel & Stream screen (the
  // generic form lacks channel/stream fields and managed-genre pickers).
  if (library.id === "live") {
    return <LiveTvCreateScreen />;
  }

  return (
    <AdminShell
      title={`New ${library.label} Title`}
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <section className="admin-stack-md" data-testid="new-title-page">
        <div className="admin-row-actions" role="group" aria-label="Choose library">
          <span className="admin-muted-small">Library:</span>
          {MEDIA_LIBRARIES.map((l) => (
            <Link
              key={l.id}
              href={`/content/new?library=${l.id}`}
              aria-current={l.id === library.id ? "true" : undefined}
            >
              {l.label}
            </Link>
          ))}
        </div>
        <CreateTitleForm library={library} />
        <p className="admin-muted-small">
          Or import instead:{" "}
          <Link href={`/content/import-wizard?library=${library.id}`}>
            Import {library.label} titles
          </Link>{" "}
          ·{" "}
          <Link href={library.route}>Back to {library.label}</Link>
        </p>
      </section>
    </AdminShell>
  );
}

export default function NewTitlePage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <NewTitlePageInner />
    </Suspense>
  );
}
