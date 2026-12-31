"use client";

import Link from "next/link";
import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleSummaryDto } from "@tongdontv/react-shared-models";
import { Button, CoverCard, Input, Toast } from "@tongdontv/react-design-system";
import { ConsumerNav } from "@/components/consumer-nav";
import { createBrowserApiClient } from "@/lib/api";

export default function SearchPage(): JSX.Element {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TitleSummaryDto[]>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    if (!query.trim()) {
      setErrorMessage("Enter a search term.");
      return;
    }
    setBusy(true);
    try {
      const res = await createBrowserApiClient().searchCatalog(query.trim(), 1, 20);
      setResults(res.data);
      setSearched(true);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Search failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ display: "grid", gap: "20px" }}>
      <ConsumerNav />
      <h1>Search Catalog</h1>
      <form onSubmit={(e) => void handleSubmit(e)} style={{ display: "flex", gap: "12px", alignItems: "end" }}>
        <Input
          label="Search catalog"
          name="q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button type="submit" loading={busy}>
          Search
        </Button>
      </form>

      {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

      {searched && results.length === 0 ? <p role="status">No matching titles found.</p> : null}

      {results.length > 0 ? (
        <section aria-label="Search results" style={{ display: "grid", gap: "12px" }}>
          <h2>Results</h2>
          <div className="studio-grid-landscape">
            {results.map((item) => (
              <div key={item.id} style={{ display: "grid", gap: "8px" }}>
                <CoverCard
                  seed={item.id}
                  title={item.title}
                  orientation="landscape"
                  topLeftBadge={item.type}
                  subtitle={item.maturityRating}
                />
                <Link href={`/title/${item.slug}`}>Open {item.title}</Link>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <p className="desktop-title-card-sub" data-testid="desktop-search-shortcut-hint">
        Shortcuts: Ctrl+K Search · Ctrl+1 Home · Ctrl+3 Account · Ctrl+5 Playlists · Esc Close
      </p>
    </main>
  );
}
