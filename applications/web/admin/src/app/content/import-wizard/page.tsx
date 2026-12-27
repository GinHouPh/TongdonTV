"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type JSX } from "react";
import { AdminShell } from "@/components/admin-shell";
import { CsvImportWizard } from "@/components/import/csv-import-wizard";
import type { ImportedDraftRecord } from "@/components/import/import-progress";
import { ProviderImportWizard } from "@/components/import/provider-import-wizard";
import { MEDIA_LIBRARIES, type MediaLibraryConfig } from "@/lib/content-helpers";

type ImportSource = "tmdb" | "omdb" | "csv";

const IMPORT_SOURCES: readonly { id: ImportSource; label: string }[] = [
  { id: "tmdb", label: "TMDb" },
  { id: "omdb", label: "OMDb" },
  { id: "csv", label: "CSV" },
];

/**
 * Clean standalone import page for the Content Studio libraries.
 *
 * The library route (/content, /content/tv, …) is now list-only (filter +
 * action bar, Editorial Catalog); editing lives on /content/[id] and manual
 * creation on /content/new. Importing stays scoped per library via
 * ?library=movies|tv|live|videos|shorts (default Movies) and the selected
 * source via ?source=tmdb|omdb|csv — this page just hosts the wizards.
 */
function resolveLibrary(param: string | null | undefined): MediaLibraryConfig {
  return MEDIA_LIBRARIES.find((l) => l.id === param) ?? MEDIA_LIBRARIES[0]!;
}

function ImportWizardPageInner(): JSX.Element {
  const searchParams = useSearchParams();
  const library = resolveLibrary(searchParams?.get("library"));
  const sourceParam = searchParams?.get("source");
  // TMDb/OMDb only catalog movies & TV. Live TV, Videos and Shorts import by
  // CSV only — force the CSV source and ignore any provider ?source=.
  const csvOnly = library.csvOnlyImport === true;
  const [importSource, setImportSource] = useState<ImportSource>(csvOnly ? "csv" : "tmdb");
  const [sessionImported, setSessionImported] = useState<ImportedDraftRecord[]>([]);

  function handleItemsImported(items: ImportedDraftRecord[]) {
    setSessionImported((prev) => {
      const seen = new Set(prev.map((p) => `${p.source}:${p.id}`));
      const additions = items.filter((v) => v.id && !seen.has(`${v.source}:${v.id}`));
      return [...additions, ...prev];
    });
  }

  useEffect(() => {
    if (csvOnly) {
      setImportSource("csv");
      return;
    }
    if (sourceParam === "omdb" || sourceParam === "csv" || sourceParam === "tmdb") {
      setImportSource(sourceParam);
    }
  }, [sourceParam, csvOnly]);
  const visibleSources = csvOnly
    ? IMPORT_SOURCES.filter((s) => s.id === "csv")
    : IMPORT_SOURCES;

  return (
    <AdminShell
      title={`Import ${library.label} Titles`}
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <section className="admin-stack-md" data-testid="import-wizard-page">
        <section aria-labelledby="import-wizard-heading">
          <h1 id="import-wizard-heading" className="admin-page-title">
            Import {library.label} titles
          </h1>
          <p className="admin-page-subtitle">
            Imports are scoped to the {library.label} library (
            <code>{library.types.join(", ")}</code>) and always create drafts.{" "}
            {csvOnly
              ? "TMDb and OMDb do not catalog this library — import by CSV. "
              : null}
            <Link href={library.route}>Back to {library.label} list</Link> ·{" "}
            <Link href={`/content/new?library=${library.id}`}>Create by hand instead</Link>
          </p>
        </section>

        <div className="admin-row-actions" role="group" aria-label="Choose library">
          <span className="admin-muted-small">Library:</span>
          {MEDIA_LIBRARIES.map((l) => (
            <Link
              key={l.id}
              href={`/content/import-wizard?library=${l.id}&source=${importSource}`}
              aria-current={l.id === library.id ? "true" : undefined}
            >
              {l.label}
            </Link>
          ))}
        </div>

        <section id="library-import" data-testid="library-import-section">
          <nav aria-label="Import source" className="admin-tabs" role="tablist">
            {visibleSources.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`library-import-tab-${t.id}`}
                aria-selected={importSource === t.id}
                aria-controls={`library-import-panel-${t.id}`}
                className="admin-tab"
                data-active={importSource === t.id ? "true" : "false"}
                onClick={() => setImportSource(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>
          {!csvOnly && importSource === "tmdb" ? (
            <div
              id="library-import-panel-tmdb"
              role="tabpanel"
              aria-labelledby="library-import-tab-tmdb"
            >
              <ProviderImportWizard
                source="tmdb"
                library={library}
                sessionImported={sessionImported}
                onItemsImported={handleItemsImported}
                onClearImported={() => setSessionImported([])}
              />
            </div>
          ) : null}
          {!csvOnly && importSource === "omdb" ? (
            <div
              id="library-import-panel-omdb"
              role="tabpanel"
              aria-labelledby="library-import-tab-omdb"
            >
              <ProviderImportWizard
                source="omdb"
                library={library}
                sessionImported={sessionImported}
                onItemsImported={handleItemsImported}
                onClearImported={() => setSessionImported([])}
              />
            </div>
          ) : null}
          {importSource === "csv" ? (
            <div
              id="library-import-panel-csv"
              role="tabpanel"
              aria-labelledby="library-import-tab-csv"
            >
              <CsvImportWizard
                library={library}
                sessionImported={sessionImported}
                onItemsImported={handleItemsImported}
                onClearImported={() => setSessionImported([])}
              />
            </div>
          ) : null}
        </section>
      </section>
    </AdminShell>
  );
}

export default function ImportWizardPage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <ImportWizardPageInner />
    </Suspense>
  );
}
