"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  CategoryDto,
  PersonDto,
  PersonStatus,
  PersonWriteDto,
  TagDto,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { renderMarkdown } from "@/lib/markdown";
import { useAdminSessionStore } from "@/stores/admin-session-store";

interface PersonalRow {
  key: string;
  value: string;
}

function slugifyPerson(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);
}

function describeApiError(err: unknown, fallback: string): string {
  if (!(err instanceof ApiClientError)) return fallback;
  const details = err.details as
    | { issues?: Array<{ path?: string; message?: string }> }
    | undefined;
  if (details?.issues && details.issues.length > 0) {
    return `${err.message}: ${details.issues
      .map((i) => `${i.path ? `${i.path} ` : ""}${i.message ?? ""}`.trim())
      .join("; ")}`;
  }
  return err.message;
}

export default function PersonEditPage(): JSX.Element {
  const params = useParams<{ id?: string }>();
  const router = useRouter();
  const rawId = params?.id;
  const personId = Array.isArray(rawId) ? rawId[0] ?? "" : rawId ?? "";
  const isNew = !personId || personId === "new";
  const accessToken = useAdminSessionStore((s) => s.accessToken);

  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [tags, setTags] = useState<TagDto[]>([]);
  const [tagQuery, setTagQuery] = useState("");

  const [name, setName] = useState("");
  const [author, setAuthor] = useState("");
  const [status, setStatus] = useState<PersonStatus>("draft");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [biography, setBiography] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [knownAs, setKnownAs] = useState("");
  const [placeOfBirth, setPlaceOfBirth] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [deathDate, setDeathDate] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [awardsText, setAwardsText] = useState("");
  const [officialSite, setOfficialSite] = useState("");
  const [height, setHeight] = useState("");
  const [personalRows, setPersonalRows] = useState<PersonalRow[]>([]);

  const hydratePerson = useCallback((p: PersonDto) => {
    setName(p.name);
    setAuthor(p.author ?? "");
    setStatus(p.status);
    setSlug(p.slug);
    setSlugTouched(true);
    setBiography(p.biography ?? "");
    setThumbnailUrl(p.thumbnailUrl ?? "");
    setExcerpt(p.excerpt ?? "");
    setKnownAs(p.knownAs ?? "");
    setPlaceOfBirth(p.placeOfBirth ?? "");
    setBirthDate(p.birthDate ?? "");
    setDeathDate(p.deathDate ?? "");
    setSeoDescription(p.seoDescription ?? "");
    setCategoryId(p.categoryId ?? "");
    setTagIds(p.tagIds ?? []);
    setAwardsText((p.awards ?? []).join("\n"));
    setOfficialSite(p.officialSite ?? "");
    setHeight(p.height ?? "");
    setPersonalRows(
      Object.entries(p.personalData ?? {}).map(([key, value]) => ({ key, value })),
    );
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    const client = createAdminApiClient();
    let cancelled = false;
    async function load() {
      try {
        const [cats, tgs, personRes] = await Promise.all([
          client.adminListCategories(),
          client.adminListTags(),
          isNew ? Promise.resolve(null) : client.adminGetPerson(personId),
        ]);
        if (cancelled) return;
        setCategories(cats.data);
        setTags(tgs.data);
        if (personRes) hydratePerson(personRes.data);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiClientError && err.status === 404) {
          setLoadError(`Person ${personId} was not found.`);
        } else {
          setLoadError(describeApiError(err, "Unable to load person."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [accessToken, isNew, personId, hydratePerson]);

  const filteredTags = useMemo(() => {
    const q = tagQuery.trim().toLowerCase();
    if (!q) return tags;
    return tags.filter(
      (t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q),
    );
  }, [tags, tagQuery]);

  const markdownPreview = useMemo(() => renderMarkdown(biography), [biography]);

  function toggleTag(id: string) {
    setTagIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugifyPerson(value));
  }

  function buildPayload(): PersonWriteDto {
    const textOrNull = (value: string) => {
      const trimmed = value.trim();
      return trimmed ? trimmed : null;
    };
    const awards = awardsText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const personalData: Record<string, string> = {};
    for (const row of personalRows) {
      const key = row.key.trim();
      if (!key) continue;
      personalData[key] = row.value.trim().slice(0, 500);
    }
    const payload: PersonWriteDto = {
      name: name.trim(),
      author: textOrNull(author),
      status,
      excerpt: textOrNull(excerpt),
      biography: textOrNull(biography),
      thumbnailUrl: textOrNull(thumbnailUrl),
      knownAs: textOrNull(knownAs),
      placeOfBirth: textOrNull(placeOfBirth),
      birthDate: birthDate.trim() ? birthDate.trim() : null,
      deathDate: deathDate.trim() ? deathDate.trim() : null,
      seoDescription: textOrNull(seoDescription),
      categoryId: categoryId || null,
      tagIds,
      awards,
      officialSite: textOrNull(officialSite),
      height: textOrNull(height),
      personalData,
    };
    const trimmedSlug = slug.trim();
    if (trimmedSlug) payload.slug = trimmedSlug;
    return payload;
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!name.trim()) {
      setErrorMessage("Person Title is required.");
      return;
    }
    setBusy(true);
    try {
      const client = createAdminApiClient();
      const payload = buildPayload();
      if (isNew) {
        const res = await client.adminCreatePerson(payload);
        setStatusMessage(`Created ${res.data.name}.`);
      } else {
        await client.adminUpdatePerson(personId, payload);
        setStatusMessage("Person saved.");
      }
      router.push("/content/persons");
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setErrorMessage("That slug is already used by another person.");
      } else {
        setErrorMessage(describeApiError(err, "Unable to save person."));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (isNew) return;
    if (!window.confirm(`Delete "${name || "this person"}"? This cannot be undone.`)) return;
    setErrorMessage(null);
    setBusy(true);
    try {
      await createAdminApiClient().adminDeletePerson(personId);
      router.push("/content/persons");
    } catch (err) {
      setErrorMessage(describeApiError(err, "Delete failed."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell
      title={isNew ? "Add Person" : `Edit Person: ${name || "…"}`}
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg" data-testid="person-edit-page">
        <section className="td-card admin-edit-hero">
          <div className="admin-edit-hero-left">
            <Link href="/content/persons" className="admin-back-link">
              &laquo; Back to Persons
            </Link>
          </div>
        </section>

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        {loading ? (
          <Card title="Loading Person">
            <Skeleton height={140} label="Loading person" />
          </Card>
        ) : loadError ? (
          <Toast tone="danger" message={loadError} />
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className="admin-stack-lg">
            <Card title="Person Details">
              <div className="admin-form-grid-2">
                <Input
                  label="Person Title *"
                  name="personName"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  required
                />
                <Input
                  label="Author"
                  name="personAuthor"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                />
                <label htmlFor="person-status" className="td-field">
                  <span className="td-label">Status</span>
                  <select
                    id="person-status"
                    className="td-input"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as PersonStatus)}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </label>
                <Input
                  label="Slug"
                  name="personSlug"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="auto-generated from title"
                />
                <label htmlFor="person-excerpt" className="td-field admin-col-span-2">
                  <span className="td-label">Excerpt</span>
                  <textarea
                    id="person-excerpt"
                    className="td-input"
                    rows={2}
                    value={excerpt}
                    onChange={(e) => setExcerpt(e.target.value)}
                  />
                </label>
                <div className="td-field">
                  <Input
                    label="Thumbnail / Photo URL"
                    name="personThumbnailUrl"
                    value={thumbnailUrl}
                    onChange={(e) => setThumbnailUrl(e.target.value)}
                    placeholder="https://…/portrait.jpg"
                  />
                  {thumbnailUrl.trim() ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumbnailUrl}
                      alt="Person thumbnail preview"
                      style={{
                        marginTop: 8,
                        width: 120,
                        maxHeight: 160,
                        objectFit: "cover",
                        borderRadius: 8,
                      }}
                    />
                  ) : (
                    <span className="admin-muted-small">No thumbnail selected yet.</span>
                  )}
                </div>
              </div>
            </Card>

            <Card title="Biography (Markdown)">
              <div className="admin-form-grid-2">
                <label htmlFor="person-biography" className="td-field">
                  <span className="td-label">Biography</span>
                  <textarea
                    id="person-biography"
                    className="td-input"
                    rows={10}
                    value={biography}
                    onChange={(e) => setBiography(e.target.value)}
                    placeholder={"## About\nWrite **markdown** here…"}
                  />
                </label>
                <div className="td-field">
                  <span className="td-label">Preview</span>
                  <div
                    data-testid="biography-preview"
                    className="admin-markdown-preview"
                    style={{
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      padding: "10px 12px",
                      minHeight: 200,
                      overflowY: "auto",
                    }}
                    dangerouslySetInnerHTML={{
                      __html: markdownPreview || "<p>Nothing to preview yet.</p>",
                    }}
                  />
                </div>
              </div>
            </Card>

            <Card title="General">
              <div className="admin-form-grid-2">
                <Input
                  label="Known as"
                  name="personKnownAs"
                  value={knownAs}
                  onChange={(e) => setKnownAs(e.target.value)}
                />
                <Input
                  label="Place of birth"
                  name="personPlaceOfBirth"
                  value={placeOfBirth}
                  onChange={(e) => setPlaceOfBirth(e.target.value)}
                />
                <label htmlFor="person-birth-date" className="td-field">
                  <span className="td-label">Birth Date</span>
                  <input
                    id="person-birth-date"
                    type="date"
                    className="td-input"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                  />
                </label>
                <label htmlFor="person-death-date" className="td-field">
                  <span className="td-label">Death Date</span>
                  <input
                    id="person-death-date"
                    type="date"
                    className="td-input"
                    value={deathDate}
                    onChange={(e) => setDeathDate(e.target.value)}
                  />
                </label>
                <label htmlFor="person-seo" className="td-field admin-col-span-2">
                  <span className="td-label">SEO Description</span>
                  <textarea
                    id="person-seo"
                    className="td-input"
                    rows={2}
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                  />
                </label>
                <label htmlFor="person-category" className="td-field">
                  <span className="td-label">Category</span>
                  <select
                    id="person-category"
                    className="td-input"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                  >
                    <option value="">None</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <span className="admin-muted-small">
                    Managed on the{" "}
                    <Link href="/content/categories" style={{ textDecoration: "underline" }}>
                      Category
                    </Link>{" "}
                    page.
                  </span>
                </label>
                <div className="td-field">
                  <span className="td-label">Tags</span>
                  <input
                    aria-label="Search tags"
                    className="td-input"
                    placeholder="Search tags…"
                    value={tagQuery}
                    onChange={(e) => setTagQuery(e.target.value)}
                    style={{ marginBottom: 6 }}
                  />
                  <div
                    className="admin-clean-list"
                    style={{
                      maxHeight: 150,
                      overflowY: "auto",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      padding: "6px 8px",
                    }}
                  >
                    {filteredTags.length === 0 ? (
                      <span className="admin-muted-small">No tags found.</span>
                    ) : (
                      filteredTags.map((t) => (
                        <label key={t.id} className="admin-checkbox-label" style={{ display: "flex" }}>
                          <input
                            type="checkbox"
                            checked={tagIds.includes(t.id)}
                            onChange={() => toggleTag(t.id)}
                          />
                          <span>{t.name}</span>
                        </label>
                      ))
                    )}
                  </div>
                  <span className="admin-muted-small">
                    Tags come from the{" "}
                    <Link href="/content/tags?from=persons" style={{ textDecoration: "underline" }}>
                      Tag
                    </Link>{" "}
                    page.
                  </span>
                </div>
              </div>
            </Card>

            <Card title="Personal Data">
              <div className="admin-form-grid-2">
                <label htmlFor="person-awards" className="td-field">
                  <span className="td-label">Awards (one per line)</span>
                  <textarea
                    id="person-awards"
                    className="td-input"
                    rows={4}
                    value={awardsText}
                    onChange={(e) => setAwardsText(e.target.value)}
                  />
                </label>
                <div className="admin-stack-md">
                  <Input
                    label="Official site"
                    name="personOfficialSite"
                    value={officialSite}
                    onChange={(e) => setOfficialSite(e.target.value)}
                    placeholder="https://…"
                  />
                  <Input
                    label="Height"
                    name="personHeight"
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    placeholder="e.g. 5 ft 10 in"
                  />
                </div>
                <div className="td-field admin-col-span-2">
                  <span className="td-label">Custom data</span>
                  {personalRows.length === 0 ? (
                    <span className="admin-muted-small">No custom attributes yet.</span>
                  ) : (
                    <div className="admin-stack-md">
                      {personalRows.map((row, index) => (
                        <div
                          key={index}
                          style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}
                        >
                          <input
                            aria-label={`Custom data key ${index + 1}`}
                            className="td-input"
                            placeholder="Label (e.g. Nickname)"
                            value={row.key}
                            onChange={(e) =>
                              setPersonalRows((prev) =>
                                prev.map((r, i) => (i === index ? { ...r, key: e.target.value } : r)),
                              )
                            }
                            style={{ maxWidth: 220 }}
                          />
                          <input
                            aria-label={`Custom data value ${index + 1}`}
                            className="td-input"
                            placeholder="Value"
                            value={row.value}
                            onChange={(e) =>
                              setPersonalRows((prev) =>
                                prev.map((r, i) => (i === index ? { ...r, value: e.target.value } : r)),
                              )
                            }
                            style={{ flex: 1, minWidth: 200 }}
                          />
                          <Button
                            variant="ghost"
                            onClick={() =>
                              setPersonalRows((prev) => prev.filter((_, i) => i !== index))
                            }
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div>
                    <Button
                      variant="secondary"
                      onClick={() => setPersonalRows((prev) => [...prev, { key: "", value: "" }])}
                    >
                      + Add custom data
                    </Button>
                  </div>
                </div>
              </div>
            </Card>

            <div className="admin-edit-footer">
              {!isNew ? (
                <Button variant="danger" disabled={busy} onClick={() => void handleDelete()}>
                  Delete Person
                </Button>
              ) : null}
              <Link href="/content/persons" className="admin-header-chip-btn">
                Cancel
              </Link>
              <Button type="submit" loading={busy}>
                {isNew ? "Create Person" : "Save Person"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </AdminShell>
  );
}
