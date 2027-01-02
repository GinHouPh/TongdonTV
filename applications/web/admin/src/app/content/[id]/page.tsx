"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type JSX,
} from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ArtworkSourceDto,
  CastCrewMemberDto,
  CategoryDto,
  ContentCollectionDto,
  GenreDto,
  MediaAssetItemDto,
  PersonDto,
  TagDto,
  TitleDetailDto,
  TitleMetadataDto,
  TitleType,
  UploadSourceDto,
  VideoSourceDto,
} from "@tongdontv/react-shared-models";
import {
  BadgeTag,
  Button,
  Card,
  FooterMetaStrip,
  Input,
  Skeleton,
  Toast,
} from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { SeasonEpisodesPanel, TvHierarchyPanel } from "@/components/content/tv-hierarchy-panel";
import { createAdminApiClient } from "@/lib/api";
import {
  ASSET_KINDS,
  mediaLibraryForType,
  buildAssetUploadMeta,
  parseCsvList,
  statusBadgeTone,
  type AssetKindOption,
} from "@/lib/content-helpers";
import { useAdminSessionStore } from "@/stores/admin-session-store";

type EditTab = "metadata" | "seasons" | "season_episodes" | "assets" | "territories" | "publishing";

const EDIT_TABS: readonly {
  id: EditTab;
  label: string;
  seriesOnly?: boolean;
  seasonOnly?: boolean;
  hideForTypes?: readonly TitleType[];
}[] = [
  { id: "metadata", label: "Metadata" },
  { id: "seasons", label: "Seasons & Episodes", seriesOnly: true },
  { id: "season_episodes", label: "Episodes", seasonOnly: true },
  { id: "assets", label: "Media Assets & Quality", hideForTypes: ["season"] },
  { id: "territories", label: "Territory Rights", hideForTypes: ["season"] },
  { id: "publishing", label: "Publishing & WF-001" },
];

function isTabVisibleForType(
  tab: (typeof EDIT_TABS)[number],
  type: TitleType,
): boolean {
  if (tab.seriesOnly && type !== "series") return false;
  if (tab.seasonOnly && type !== "season") return false;
  if (tab.hideForTypes && tab.hideForTypes.includes(type)) return false;
  return true;
}

function editPagePrefixForType(type?: TitleType): string {
  switch (type) {
    case "series":
      return "Edit TV Show";
    case "season":
      return "Edit Season";
    case "episode":
      return "Edit Episode";
    default:
      return "Edit Media";
  }
}

type MetaCategory =
  | "recommended"
  | "cast"
  | "crew"
  | "categories"
  | "collections"
  | "genres"
  | "tags"
  | "additional"
  | "advertisement";

const META_CATEGORIES: readonly { id: MetaCategory; label: string }[] = [
  { id: "recommended", label: "Recommended Movies" },
  { id: "cast", label: "Cast" },
  { id: "crew", label: "Crew" },
  { id: "categories", label: "Categories" },
  { id: "collections", label: "Collections" },
  { id: "genres", label: "Genres" },
  { id: "tags", label: "Tags" },
  { id: "additional", label: "Additional Data" },
  { id: "advertisement", label: "Advertisement" },
];

type AssetSection = "general" | "video" | "audio" | "subtitles" | "artwork";

const ASSET_SECTIONS: readonly { id: AssetSection; label: string }[] = [
  { id: "general", label: "General" },
  { id: "video", label: "Video Source" },
  { id: "audio", label: "Audio Source" },
  { id: "subtitles", label: "Subtitles" },
  { id: "artwork", label: "Posters / Backdrops / TV Artworks" },
];

const ARTWORK_KINDS: readonly ArtworkSourceDto["kind"][] = [
  "poster",
  "landscape",
  "tv_artwork",
  "thumbnail",
  "backdrop",
];

const CREW_ROLE_KEYWORDS = [
  "director",
  "writer",
  "producer",
  "creator",
  "screenplay",
  "story",
  "editor",
  "composer",
  "cinematography",
  "executive",
  "crew",
  "showrunner",
  "production",
];

function isCrewRole(role: string): boolean {
  const normalized = role.trim().toLowerCase();
  return CREW_ROLE_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function isDisplayableUrl(url: string): boolean {
  return /^(https?:\/\/|\/|blob:|data:)/i.test(url.trim());
}

function navIdsForTitleType(type?: TitleType): {
  level2Id?: string;
  level3Id?: string;
} {
  switch (type) {
    case "series":
      return { level2Id: "cnt-tv", level3Id: "cnt-tv-list" };
    case "season":
      return { level2Id: "cnt-tv", level3Id: "cnt-tv-seasons" };
    case "episode":
      return { level2Id: "cnt-tv", level3Id: "cnt-tv-episodes" };
    case "live_tv":
      return { level2Id: "cnt-live", level3Id: "cnt-live-list" };
    case "trailer":
    case "audio":
      return { level2Id: "cnt-videos", level3Id: "cnt-vid-list" };
    case "short":
      return { level2Id: "cnt-shorts", level3Id: "cnt-sho-list" };
    case "movie":
      return { level2Id: "cnt-movies", level3Id: "cnt-mov-list" };
    default:
      return {};
  }
}

function describeError(err: unknown, fallback: string): string {
  if (!(err instanceof ApiClientError)) {
    return err instanceof Error ? err.message : fallback;
  }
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

function tabFromSectionParam(raw: string | null): EditTab {
  return raw === "assets" || raw === "territories" || raw === "publishing" ? raw : "metadata";
}

// useSearchParams requires a Suspense boundary for static prerendering in
// Next.js — the default export wraps the editor (deep-scan build fix).
export default function ContentEditPage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <ContentEditPageInner />
    </Suspense>
  );
}

function ContentEditPageInner(): JSX.Element {
  const params = useParams<{ id?: string }>();
  const searchParams = useSearchParams();
  const rawId = params?.id;
  const titleId = Array.isArray(rawId) ? rawId[0] ?? "" : rawId ?? "";
  const accessToken = useAdminSessionStore((s) => s.accessToken);

  const sectionParam = searchParams?.get("section") ?? null;
  const [activeTab, setActiveTab] = useState<EditTab>(() => tabFromSectionParam(sectionParam));
  useEffect(() => {
    setActiveTab(tabFromSectionParam(sectionParam));
  }, [sectionParam]);

  const [titleRecord, setTitleRecord] = useState<TitleDetailDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [streamUrl, setStreamUrl] = useState("");
  const [channelNumber, setChannelNumber] = useState("");

  // ---- Metadata row 1 ----
  const [editTitleText, setEditTitleText] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editType, setEditType] = useState<TitleType>("movie");
  const [editParentId, setEditParentId] = useState("");
  const [metaSeasonNumber, setMetaSeasonNumber] = useState("");
  const [metaEpisodeNumber, setMetaEpisodeNumber] = useState("");
  const [editMaturity, setEditMaturity] = useState("pg13");
  const [editSynopsis, setEditSynopsis] = useState("");
  const [metaAuthor, setMetaAuthor] = useState("");
  const [metaExcerpt, setMetaExcerpt] = useState("");
  const [metaThumbnailUrl, setMetaThumbnailUrl] = useState("");
  const [metaPosterUrl, setMetaPosterUrl] = useState("");
  const [metaBackdropUrl, setMetaBackdropUrl] = useState("");

  // ---- Metadata row 2 ----
  const [metaCategory, setMetaCategory] = useState<MetaCategory>("recommended");
  const [editRelatedTitleIds, setEditRelatedTitleIds] = useState<string[]>([]);
  const [recommendedQuery, setRecommendedQuery] = useState("");
  const [editCastCrew, setEditCastCrew] = useState<CastCrewMemberDto[]>([]);
  const [castQuery, setCastQuery] = useState("");
  const [crewQuery, setCrewQuery] = useState("");
  const [crewRoleInput, setCrewRoleInput] = useState("Crew");
  const [personResults, setPersonResults] = useState<PersonDto[]>([]);
  const [editGenres, setEditGenres] = useState<string[]>([]);
  const [genreQuery, setGenreQuery] = useState("");
  // CR-037: Genres are managed items assigned by name; created from library menus.
  const [genres, setGenres] = useState<GenreDto[]>([]);
  const [metaTagIds, setMetaTagIds] = useState<string[]>([]);
  const [tagQuery, setTagQuery] = useState("");
  const [tags, setTags] = useState<TagDto[]>([]);
  // CR-036: Category/Collections copied from Person > Category/Tag.
  const [metaCategoryId, setMetaCategoryId] = useState("");
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [metaCollectionIds, setMetaCollectionIds] = useState<string[]>([]);
  const [collectionQuery, setCollectionQuery] = useState("");
  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);
  const [catalogTitles, setCatalogTitles] = useState<TitleDetailDto[]>([]);
  const [metaSeoDescription, setMetaSeoDescription] = useState("");
  const [metaTrailerUrl, setMetaTrailerUrl] = useState("");
  const [metaViewCount, setMetaViewCount] = useState("");
  const [notificationEnabled, setNotificationEnabled] = useState(false);
  const [upcoming, setUpcoming] = useState(false);
  const [adsEnabled, setAdsEnabled] = useState(false);
  const [metaImdbId, setMetaImdbId] = useState("");
  const [metaTmdbId, setMetaTmdbId] = useState("");
  const [metaYear, setMetaYear] = useState("");
  const [metaRating, setMetaRating] = useState("");
  const [metaReleaseDate, setMetaReleaseDate] = useState("");
  const [metaLastAirDate, setMetaLastAirDate] = useState("");
  const [metaInProduction, setMetaInProduction] = useState(false);
  const [metaNetworksText, setMetaNetworksText] = useState("");
  const [metaRelatedProductsText, setMetaRelatedProductsText] = useState("");

  // ---- Media Assets & Quality ----
  const [activeAssetSection, setActiveAssetSection] = useState<AssetSection>("general");
  const [assetSourceMode, setAssetSourceMode] = useState<"upload" | "embed" | "url">("upload");
  const [generalUrl, setGeneralUrl] = useState("");
  const [generalAffiliate, setGeneralAffiliate] = useState(false);
  const [metaRuntimeMinutes, setMetaRuntimeMinutes] = useState("");
  const [metaCensorRating, setMetaCensorRating] = useState("");
  const [metaLanguages, setMetaLanguages] = useState<string[]>([]);
  const [languageInput, setLanguageInput] = useState("");
  const [videoSources, setVideoSources] = useState<VideoSourceDto[]>([]);
  const [vsName, setVsName] = useState("");
  const [vsUrl, setVsUrl] = useState("");
  const [vsAffiliate, setVsAffiliate] = useState(false);
  const [vsLanguage, setVsLanguage] = useState("");
  const [vsQuality, setVsQuality] = useState("");
  const [vsDateAdded, setVsDateAdded] = useState("");
  const [vsDownloadUrl, setVsDownloadUrl] = useState("");
  const [audioSources, setAudioSources] = useState<UploadSourceDto[]>([]);
  const [subtitleSources, setSubtitleSources] = useState<UploadSourceDto[]>([]);
  const [artworkSources, setArtworkSources] = useState<ArtworkSourceDto[]>([]);
  const [artKind, setArtKind] = useState<ArtworkSourceDto["kind"]>("poster");
  const [artLabel, setArtLabel] = useState("");
  const [artUrl, setArtUrl] = useState("");
  const [artFile, setArtFile] = useState<File | null>(null);

  const [titleAssets, setTitleAssets] = useState<MediaAssetItemDto[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // ---- Territory & publishing ----
  const [countryCode, setCountryCode] = useState("US");
  const [accessType, setAccessType] = useState<"svod" | "tvod" | "avod" | "free">("svod");
  const [isTerritoryAllowed, setIsTerritoryAllowed] = useState(true);
  const [savedTerritories, setSavedTerritories] = useState<string[]>([]);
  const [schedulePublishAt, setSchedulePublishAt] = useState("");

  const hydrateTitleFields = useCallback((item: TitleDetailDto) => {
    setTitleRecord(item);
    setEditTitleText(item.title);
    setEditSlug(item.slug);
    setEditType(item.type);
    setEditParentId(item.parentTitleId ?? "");
    const sNum = item.seasonNumber ?? item.metadata?.seasonNumber;
    const eNum = item.episodeNumber ?? item.metadata?.episodeNumber;
    setMetaSeasonNumber(sNum != null ? String(sNum) : "");
    setMetaEpisodeNumber(eNum != null ? String(eNum) : "");
    setEditMaturity(item.maturityRating);
    setEditSynopsis(item.synopsis ?? "");
    setEditGenres(item.genres ?? []);
    setEditCastCrew(item.castCrew ?? []);
    setEditRelatedTitleIds(item.relatedTitleIds ?? []);
    setStreamUrl(item.streamUrl ?? "");
    setChannelNumber(item.channelNumber ?? "");

    const meta = item.metadata;
    setMetaAuthor(meta?.author ?? "");
    setMetaExcerpt(meta?.excerpt ?? "");
    setMetaThumbnailUrl(meta?.thumbnailUrl ?? "");
    setMetaPosterUrl(meta?.posterUrl ?? "");
    setMetaBackdropUrl(meta?.backdropUrl ?? "");
    setMetaSeoDescription(meta?.seoDescription ?? "");
    setMetaTrailerUrl(meta?.trailerUrl ?? "");
    setMetaViewCount(meta?.viewCount != null ? String(meta.viewCount) : "");
    setNotificationEnabled(meta?.notificationEnabled ?? false);
    setUpcoming(meta?.upcoming ?? false);
    setAdsEnabled(meta?.adsEnabled ?? false);
    setMetaImdbId(meta?.imdbId ?? "");
    setMetaTmdbId(meta?.tmdbId ?? "");
    setMetaYear(meta?.year != null ? String(meta.year) : "");
    setMetaRating(meta?.rating != null ? String(meta.rating) : "");
    setMetaReleaseDate(meta?.releaseDate ?? "");
    setMetaLastAirDate(meta?.lastAirDate ?? "");
    setMetaInProduction(meta?.inProduction ?? false);
    setMetaNetworksText((meta?.networks ?? []).join(", "));
    if (item.type === "season" || item.type === "episode") {
      setMetaCategory("additional");
    }
    setMetaTagIds(meta?.tagIds ?? []);
    setMetaCategoryId(meta?.categoryId ?? "");
    setMetaCollectionIds(meta?.collectionIds ?? []);
    setMetaRelatedProductsText((meta?.relatedProductIds ?? []).join(", "));
    setMetaRuntimeMinutes(meta?.runtimeMinutes != null ? String(meta.runtimeMinutes) : "");
    setMetaCensorRating(meta?.censorRating ?? "");
    setMetaLanguages(meta?.languages ?? []);
    setAssetSourceMode(meta?.assetSourceMode ?? "upload");
    const allVideoSources = meta?.videoSources ?? [];
    const general = allVideoSources.find((v) => v.id === "general");
    setGeneralUrl(general?.url ?? "");
    setGeneralAffiliate(general?.isAffiliate ?? false);
    setVideoSources(allVideoSources.filter((v) => v.id !== "general"));
    setAudioSources(meta?.audioSources ?? []);
    setSubtitleSources(meta?.subtitleSources ?? []);
    setArtworkSources(meta?.artworkSources ?? []);
  }, []);

  const loadTitleAndAssets = useCallback(async () => {
    if (!titleId) return;
    setLoading(true);
    setLoadingAssets(true);
    setLoadError(null);
    const client = createAdminApiClient();
    try {
      let found: TitleDetailDto;
      try {
        const res = await client.adminGetTitle(titleId);
        found = res.data;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) {
          setLoadError(`Title ${titleId} was not found in the editorial catalog.`);
          return;
        }
        throw err;
      }
      hydrateTitleFields(found);

      const [assetsRes, titlesRes, tagsRes, genresRes, categoriesRes, collectionsRes] =
        await Promise.all([
          client.adminListTitleAssets(titleId),
          Promise.resolve()
            .then(() => client.adminListTitles({ page: 1, limit: 100 }))
            .catch(() => null),
          Promise.resolve()
            .then(() => client.adminListTags())
            .catch(() => null),
          Promise.resolve()
            .then(() => client.adminListGenres())
            .catch(() => null),
          Promise.resolve()
            .then(() => client.adminListCategories())
            .catch(() => null),
          Promise.resolve()
            .then(() => client.adminListCollections())
            .catch(() => null),
        ]);
      setTitleAssets(assetsRes.data);
      if (titlesRes) setCatalogTitles(titlesRes.data);
      if (tagsRes) setTags(tagsRes.data);
      if (genresRes) setGenres(genresRes.data);
      if (categoriesRes) setCategories(categoriesRes.data);
      if (collectionsRes) setCollections(collectionsRes.data);
    } catch (err) {
      setLoadError(describeError(err, "Unable to load media record."));
    } finally {
      setLoading(false);
      setLoadingAssets(false);
    }
  }, [titleId, hydrateTitleFields]);

  useEffect(() => {
    if (!accessToken || !titleId) return;
    void loadTitleAndAssets();
  }, [accessToken, titleId, loadTitleAndAssets]);

  // Person directory search for Cast / Crew pickers.
  useEffect(() => {
    if (!accessToken) return;
    if (metaCategory !== "cast" && metaCategory !== "crew") return;
    const q = metaCategory === "cast" ? castQuery.trim() : crewQuery.trim();
    if (!q) {
      setPersonResults([]);
      return;
    }
    let cancelled = false;
    createAdminApiClient()
      .adminListPersons({ q, limit: 8 })
      .then((res) => {
        if (!cancelled) setPersonResults(res.data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [accessToken, metaCategory, castQuery, crewQuery]);

  async function refreshAssetsOnly() {
    if (!titleId) return;
    setLoadingAssets(true);
    try {
      const assetsRes = await createAdminApiClient().adminListTitleAssets(titleId);
      setTitleAssets(assetsRes.data);
    } catch (err) {
      setErrorMessage(describeError(err, "Unable to refresh media assets."));
    } finally {
      setLoadingAssets(false);
    }
  }

  const castMembers = useMemo(
    () => editCastCrew.filter((m) => !isCrewRole(m.role)),
    [editCastCrew],
  );
  const crewMembers = useMemo(
    () => editCastCrew.filter((m) => isCrewRole(m.role)),
    [editCastCrew],
  );

  const titleNameById = useMemo(
    () => new Map(catalogTitles.map((t) => [t.id, t.title])),
    [catalogTitles],
  );

  const recommendedSuggestions = useMemo(() => {
    const q = recommendedQuery.trim().toLowerCase();
    if (!q) return [];
    return catalogTitles
      .filter(
        (t) =>
          !editRelatedTitleIds.includes(t.id) &&
          (t.title.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q)),
      )
      .slice(0, 8);
  }, [catalogTitles, recommendedQuery, editRelatedTitleIds]);

  // CR-037: assign-only — suggestions come from the managed genres list,
  // never from free text typed in the editor. Currently-assigned genres that
  // are not in the managed list (legacy data) stay removable but un-re-addable.
  const genreSuggestions = useMemo(() => {
    const q = genreQuery.trim().toLowerCase();
    return genres
      .map((g) => g.name)
      .filter((g) => !editGenres.includes(g) && (!q || g.toLowerCase().includes(q)))
      .sort((a, b) => a.localeCompare(b))
      .slice(0, 12);
  }, [genres, editGenres, genreQuery]);

  const filteredTags = useMemo(() => {
    const q = tagQuery.trim().toLowerCase();
    if (!q) return tags;
    return tags.filter(
      (t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q),
    );
  }, [tags, tagQuery]);

  const tagNameById = useMemo(() => new Map(tags.map((t) => [t.id, t.name])), [tags]);

  const filteredCollections = useMemo(() => {
    const q = collectionQuery.trim().toLowerCase();
    if (!q) return collections;
    return collections.filter(
      (c) => c.title.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q),
    );
  }, [collections, collectionQuery]);

  const collectionNameById = useMemo(
    () => new Map(collections.map((c) => [c.id, c.title])),
    [collections],
  );

  function addRelatedTitle(id: string) {
    setEditRelatedTitleIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setRecommendedQuery("");
  }
  function removeRelatedTitle(id: string) {
    setEditRelatedTitleIds((prev) => prev.filter((x) => x !== id));
  }

  function addCastPerson(person: PersonDto) {
    setEditCastCrew((prev) => {
      if (prev.some((m) => m.name.toLowerCase() === person.name.toLowerCase() && !isCrewRole(m.role))) {
        return prev;
      }
      return [...prev, { name: person.name, role: "Cast" }];
    });
    setCastQuery("");
  }

  function addCrewPerson(person: PersonDto) {
    const role = crewRoleInput.trim() || "Crew";
    setEditCastCrew((prev) => {
      if (
        prev.some(
          (m) => m.name.toLowerCase() === person.name.toLowerCase() && m.role.toLowerCase() === role.toLowerCase(),
        )
      ) {
        return prev;
      }
      return [...prev, { name: person.name, role }];
    });
    setCrewQuery("");
  }

  function removeCastCrewMember(member: CastCrewMemberDto) {
    setEditCastCrew((prev) =>
      prev.filter((m) => !(m.name === member.name && m.role === member.role)),
    );
  }

  function addGenre(value: string) {
    const genre = value.trim().slice(0, 64);
    if (!genre) return;
    setEditGenres((prev) => (prev.includes(genre) ? prev : [...prev, genre]));
    setGenreQuery("");
  }
  function removeGenre(genre: string) {
    setEditGenres((prev) => prev.filter((g) => g !== genre));
  }

  function toggleTag(id: string) {
    setMetaTagIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleCollection(id: string) {
    setMetaCollectionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function addLanguage() {
    const raw = languageInput.trim();
    if (!raw) return;
    const values = raw.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 16);
    setMetaLanguages((prev) => {
      const next = [...prev];
      for (const v of values) if (!next.includes(v)) next.push(v);
      return next;
    });
    setLanguageInput("");
  }

  function buildMetadataPayload(): TitleMetadataDto {
    const text = (v: string) => (v.trim() ? v.trim() : undefined);
    const num = (v: string) => {
      const t = v.trim();
      if (!t) return undefined;
      const n = Number(t);
      return Number.isFinite(n) ? n : undefined;
    };
    const out: TitleMetadataDto = {};
    const put = (key: keyof TitleMetadataDto, value: unknown) => {
      if (value !== undefined) (out as Record<string, unknown>)[key as string] = value;
    };
    put("author", text(metaAuthor));
    put("excerpt", text(metaExcerpt));
    put("thumbnailUrl", text(metaThumbnailUrl) ?? text(metaPosterUrl) ?? text(metaBackdropUrl));
    put("posterUrl", text(metaPosterUrl));
    put("backdropUrl", text(metaBackdropUrl));
    put("seoDescription", text(metaSeoDescription));
    put("trailerUrl", text(metaTrailerUrl));
    put("viewCount", num(metaViewCount));
    out.notificationEnabled = notificationEnabled;
    out.upcoming = upcoming;
    out.adsEnabled = adsEnabled;
    put("imdbId", text(metaImdbId));
    if (metaTmdbId.trim() !== (titleRecord?.metadata?.tmdbId ?? "")) {
      put("tmdbId", text(metaTmdbId));
    }
    const origYear = titleRecord?.metadata?.year != null ? String(titleRecord.metadata.year) : "";
    if (metaYear.trim() !== origYear) {
      put("year", num(metaYear));
    }
    const origRating = titleRecord?.metadata?.rating != null ? String(titleRecord.metadata.rating) : "";
    if (metaRating.trim() !== origRating) {
      put("rating", num(metaRating));
    }
    put("releaseDate", text(metaReleaseDate));
    if (metaLastAirDate.trim() !== (titleRecord?.metadata?.lastAirDate ?? "")) {
      put("lastAirDate", text(metaLastAirDate));
    }
    if (editType === "series") {
      if (metaInProduction !== (titleRecord?.metadata?.inProduction ?? false)) {
        out.inProduction = metaInProduction;
      }
      if (metaNetworksText.trim() !== (titleRecord?.metadata?.networks ?? []).join(", ")) {
        out.networks = parseCsvList(metaNetworksText);
      }
    }
    put("runtimeMinutes", num(metaRuntimeMinutes));
    put("seasonNumber", num(metaSeasonNumber));
    put("episodeNumber", num(metaEpisodeNumber));
    put("censorRating", text(metaCensorRating));
    out.languages = metaLanguages;
    out.tagIds = metaTagIds;
    out.categoryId = metaCategoryId || null;
    out.collectionIds = metaCollectionIds;
    out.relatedProductIds = parseCsvList(metaRelatedProductsText);
    out.assetSourceMode = assetSourceMode;

    const videoForSave: VideoSourceDto[] = [...videoSources];
    if (assetSourceMode !== "upload") {
      const url = generalUrl.trim();
      if (url || generalAffiliate) {
        videoForSave.unshift({
          id: "general",
          name: assetSourceMode === "embed" ? "Embedded source" : "Primary URL",
          url,
          isAffiliate: generalAffiliate,
          language: metaLanguages[0] ?? "",
          quality: "",
          dateAdded: new Date().toISOString().slice(0, 10),
          downloadUrl: "",
        });
      }
    }
    out.videoSources = videoForSave;
    out.audioSources = audioSources;
    out.subtitleSources = subtitleSources;
    out.artworkSources = artworkSources;
    return out;
  }

  function validateTitle(): string | null {
    if (!editSlug.trim() || !editTitleText.trim()) {
      return "Slug and title are required.";
    }
    const urlOk = (v: string) => /^https?:\/\/\S+$/i.test(v.trim());
    if (metaPosterUrl.trim() && !urlOk(metaPosterUrl)) {
      return "Portrait poster URL must be a valid http(s) URL.";
    }
    if (metaBackdropUrl.trim() && !urlOk(metaBackdropUrl)) {
      return "Landscape backdrop URL must be a valid http(s) URL.";
    }
    if (metaReleaseDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(metaReleaseDate.trim())) {
      return "Release date must be formatted YYYY-MM-DD.";
    }
    if (metaImdbId.trim() && !/^tt\d+$/.test(metaImdbId.trim())) {
      return "IMDb ID must look like tt0133093.";
    }
    if (editType === "live_tv" && streamUrl.trim() && !urlOk(streamUrl)) {
      return "Live stream URL must be a valid http(s) URL.";
    }
    return null;
  }

  async function saveTitle() {
    if (!titleRecord) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const validation = validateTitle();
    if (validation) {
      setErrorMessage(validation);
      return;
    }
    setBusy(true);
    try {
      const res = await createAdminApiClient().adminUpdateTitle(titleRecord.id, {
        slug: editSlug.trim(),
        type: editType,
        parentTitleId: editParentId.trim() ? editParentId.trim() : null,
        title: editTitleText.trim(),
        synopsis: editSynopsis.trim() || null,
        maturityRating: editMaturity.trim() || "pg13",
        genres: editGenres,
        castCrew: editCastCrew,
        relatedTitleIds: editRelatedTitleIds,
        ...(editType === "live_tv"
          ? {
              streamUrl: streamUrl.trim() || null,
              channelNumber: channelNumber.trim() || null,
            }
          : {}),
        metadata: buildMetadataPayload(),
        version: titleRecord.version ?? 1,
      });
      hydrateTitleFields(res.data);
      setStatusMessage(`Updated title ${res.data.title} (v${res.data.version ?? 1}).`);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setErrorMessage("Version conflict: reload the latest version before saving.");
      } else {
        setErrorMessage(describeError(err, "Update title failed."));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateTitle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveTitle();
  }

  async function uploadAssetBytes(kind: string, file: File) {
    if (!titleRecord) throw new Error("Title not loaded.");
    let checksum = `sha256:${titleRecord.id.slice(0, 8)}:${kind}`;
    try {
      const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      checksum = `sha256:${[...new Uint8Array(digest)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")}`;
    } catch {
      // Non-secure context (no WebCrypto): keep the placeholder checksum; the
      // presigned upload flow still works.
    }
    const res = await createAdminApiClient().adminCreateAssetUploadUrl({
      titleId: titleRecord.id,
      kind,
      filename: file.name,
      contentType:
        file.type || buildAssetUploadMeta(titleRecord.id, titleRecord.title, kind as AssetKindOption).contentType,
      byteSize: file.size,
      checksum,
    });
    const putResponse = await fetch(res.uploadUrl, {
      method: "PUT",
      headers: { "content-type": file.type || "application/octet-stream" },
      body: file,
    });
    if (!putResponse.ok) {
      throw new Error(
        `Storage upload failed (${putResponse.status}). The presigned URL may have expired — pick the file again.`,
      );
    }
    return res;
  }

  async function handleUploadAsset(kind: AssetKindOption, file: File) {
    if (!titleRecord) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setUploadingAsset(true);
    setUploadProgress(null);
    try {
      const res = await uploadAssetBytes(kind, file);
      setUploadProgress(100);
      setStatusMessage(
        `Uploaded ${file.name} (${kind}) for ${titleRecord.title}: ${res.storageKey}. ` +
          (kind === "video_source"
            ? "FFmpeg packaging has been queued."
            : "The asset is now listed below."),
      );
      await refreshAssetsOnly();
    } catch (err) {
      setErrorMessage(describeError(err, "Asset upload failed."));
    } finally {
      setUploadingAsset(false);
    }
  }

  async function handleUploadSourceFile(
    kind: "audio" | "subtitle",
    itemId: string,
    file: File,
  ) {
    if (!titleRecord) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setUploadingAsset(true);
    try {
      const res = await uploadAssetBytes(kind, file);
      const updater = (prev: UploadSourceDto[]) =>
        prev.map((s) =>
          s.id === itemId ? { ...s, fileName: file.name, storageKey: res.storageKey } : s,
        );
      if (kind === "audio") setAudioSources(updater);
      else setSubtitleSources(updater);
      setStatusMessage(`Uploaded ${file.name} (${kind}).`);
      await refreshAssetsOnly();
    } catch (err) {
      setErrorMessage(describeError(err, "Source upload failed."));
    } finally {
      setUploadingAsset(false);
    }
  }

  async function handleAddArtwork() {
    const url = artUrl.trim();
    if (!url && !artFile) {
      setErrorMessage("Provide an artwork URL or choose a file to upload.");
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      let finalUrl = url;
      let finalLabel = artLabel.trim();
      if (artFile) {
        const uploadKind: AssetKindOption =
          artKind === "landscape" || artKind === "backdrop"
            ? "backdrop"
            : artKind === "tv_artwork"
              ? "tv_artwork"
              : "poster";
        const res = await uploadAssetBytes(uploadKind, artFile);
        if (!finalUrl) finalUrl = res.storageKey;
        if (!finalLabel) finalLabel = artFile.name;
        await refreshAssetsOnly();
      }
      setArtworkSources((prev) => [
        ...prev,
        {
          id: makeId("art"),
          kind: artKind,
          label: finalLabel,
          url: finalUrl,
        },
      ]);
      setArtLabel("");
      setArtUrl("");
      setArtFile(null);
      setStatusMessage("Artwork source added.");
    } catch (err) {
      setErrorMessage(describeError(err, "Adding artwork failed."));
    } finally {
      setBusy(false);
    }
  }

  function handleAddVideoSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!vsName.trim()) {
      setErrorMessage("Video source name is required.");
      return;
    }
    if (!vsUrl.trim()) {
      setErrorMessage("Video source URL is required.");
      return;
    }
    setVideoSources((prev) => [
      ...prev,
      {
        id: makeId("vs"),
        name: vsName.trim(),
        url: vsUrl.trim(),
        isAffiliate: vsAffiliate,
        language: vsLanguage.trim(),
        quality: vsQuality.trim(),
        dateAdded: vsDateAdded.trim() || new Date().toISOString().slice(0, 10),
        downloadUrl: vsDownloadUrl.trim(),
      },
    ]);
    setVsName("");
    setVsUrl("");
    setVsAffiliate(false);
    setVsLanguage("");
    setVsQuality("");
    setVsDateAdded("");
    setVsDownloadUrl("");
  }

  function handleAddUploadSource(kind: "audio" | "subtitle") {
    const item: UploadSourceDto = { id: makeId(kind), label: "" };
    if (kind === "audio") setAudioSources((prev) => [...prev, item]);
    else setSubtitleSources((prev) => [...prev, item]);
  }

  function updateUploadSource(
    kind: "audio" | "subtitle",
    id: string,
    patch: Partial<UploadSourceDto>,
  ) {
    const updater = (prev: UploadSourceDto[]) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch } : s));
    if (kind === "audio") setAudioSources(updater);
    else setSubtitleSources(updater);
  }

  function removeUploadSource(kind: "audio" | "subtitle", id: string) {
    const updater = (prev: UploadSourceDto[]) => prev.filter((s) => s.id !== id);
    if (kind === "audio") setAudioSources(updater);
    else setSubtitleSources(updater);
  }

  async function handleSaveTerritory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!titleRecord) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const code = countryCode.trim().toUpperCase();
    if (code.length !== 2) {
      setErrorMessage("Territory country code must be 2 letters (e.g., US).");
      return;
    }
    setBusy(true);
    try {
      const res = await createAdminApiClient().adminUpsertTerritoryRight(titleRecord.id, {
        countryCode: code,
        accessType,
        isAllowed: isTerritoryAllowed,
      });
      const entry = `${res.data.countryCode} (${res.data.accessType}, ${res.data.isAllowed ? "allowed" : "blocked"})`;
      setSavedTerritories((prev) => [
        entry,
        ...prev.filter((x) => !x.startsWith(`${res.data.countryCode} (`)),
      ]);
      setStatusMessage(
        `Territory ${res.data.countryCode} (${res.data.accessType}) saved for ${titleRecord.title}.`,
      );
    } catch (err) {
      setErrorMessage(describeError(err, "Saving territory right failed."));
    } finally {
      setBusy(false);
    }
  }

  async function handleTransition(targetStatus: string) {
    if (!titleRecord) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const publishAt =
        targetStatus === "scheduled" && schedulePublishAt.trim()
          ? schedulePublishAt.trim()
          : undefined;
      const res = await createAdminApiClient().adminTransitionTitle(titleRecord.id, {
        targetStatus,
        ...(publishAt ? { publishAt } : {}),
      });
      setTitleRecord((prev) => (prev ? { ...prev, ...res.data } : prev));
      setStatusMessage(`Title ${titleRecord.title} moved to ${targetStatus}.`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        const blockers = Array.isArray(err.details?.blockers)
          ? ` (${(err.details.blockers as string[]).join(", ")})`
          : "";
        setErrorMessage(`${err.message}${blockers}`);
      } else {
        setErrorMessage("Transition failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePreview() {
    if (!titleRecord) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const grant = await createAdminApiClient().adminPreviewPlayback(titleRecord.id, "hls");
      setPreviewUrl(grant.streamUrl);
      setStatusMessage(`Preview authorized for ${titleRecord.title} until ${grant.expiresAt}.`);
    } catch (err) {
      setErrorMessage(describeError(err, "Preview authorization failed."));
    }
  }

  const readyAssetCount = titleAssets.filter((a) => a.processingStatus === "ready").length;

  const metaCategoryCounts: Record<MetaCategory, number> = {
    recommended: editRelatedTitleIds.length,
    cast: castMembers.length,
    crew: crewMembers.length,
    categories: metaCategoryId ? 1 : 0,
    collections: metaCollectionIds.length,
    genres: editGenres.length,
    tags: metaTagIds.length,
    additional: 0,
    advertisement: adsEnabled ? 1 : 0,
  };

  const assetsByKind = (kinds: string[]) =>
    titleAssets.filter((a) => kinds.includes(a.kind));

  // CR-043: shared taxonomy links stay scoped to this title's media library.
  const taxonomyFromQuery = titleRecord
    ? `?from=${mediaLibraryForType(titleRecord.type).id}`
    : "";

  const navIds = navIdsForTitleType(titleRecord?.type);

  return (
    <AdminShell
      title={titleRecord ? `${editPagePrefixForType(titleRecord.type)}: ${titleRecord.title}` : "Edit Media"}
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
      {...(navIds.level2Id ? { activeLevel2Id: navIds.level2Id } : {})}
      {...(navIds.level3Id ? { activeLevel3Id: navIds.level3Id } : {})}
    >
      <div className="admin-stack-lg">
        <section className="td-card admin-edit-hero">
          <div className="admin-edit-hero-left">
            <div className="admin-row-actions" style={{ flexWrap: "wrap" }}>
              <Link
                href={
                  titleRecord
                    ? `/content/media-manager?tab=${
                        titleRecord.type === "series" ||
                        titleRecord.type === "season" ||
                        titleRecord.type === "episode"
                          ? "tv"
                          : titleRecord.type === "live_tv"
                            ? "live"
                            : titleRecord.type === "trailer" ||
                                titleRecord.type === "audio" ||
                                titleRecord.type === "short"
                              ? "videos"
                              : "movies"
                      }`
                    : "/content/media-manager"
                }
                className="admin-back-link"
                data-hint="Return to Media Manager"
              >
                &laquo; Back to{" "}
                {titleRecord ? mediaLibraryForType(titleRecord.type).label : "Media Manager"}
              </Link>
              {titleRecord?.parentTitleId ? (
                <Link
                  href={`/content/${titleRecord.parentTitleId}`}
                  className="admin-back-link"
                  data-testid="parent-breadcrumb-link"
                >
                  · {titleRecord.type === "season" ? "Parent TV Show" : "Parent Season"}
                </Link>
              ) : null}
            </div>
            {titleRecord ? (
              <div className="admin-media-title-row">
                <strong className="admin-hero-title">{titleRecord.title}</strong>
                <BadgeTag tone="neutral">{titleRecord.type}</BadgeTag>
                <BadgeTag tone={statusBadgeTone(titleRecord.editorialStatus)}>
                  {titleRecord.editorialStatus ?? "draft"}
                </BadgeTag>
                <BadgeTag tone="neutral">v{titleRecord.version ?? 1}</BadgeTag>
              </div>
            ) : null}
          </div>

          {titleRecord ? (
            <div className="admin-toolbar-group">
              {titleRecord.type === "live_tv" ? (
                <Link
                  href={`/content/live/schedule?channel=${titleRecord.id}`}
                  className="admin-header-chip-btn"
                >
                  Open schedule
                </Link>
              ) : null}
              <Button
                variant="secondary"
                hint="Reload latest title metadata and assets"
                onClick={() => void loadTitleAndAssets()}
              >
                Reload Latest
              </Button>
              <Button
                variant="ghost"
                hint="Authorize preview playback stream"
                onClick={() => void handlePreview()}
              >
                Preview Stream
              </Button>
            </div>
          ) : null}
        </section>

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        {loading ? (
          <Card title="Loading Media">
            <Skeleton height={140} label="Loading media details" />
          </Card>
        ) : loadError ? (
          <Toast tone="danger" message={loadError} />
        ) : titleRecord ? (
          <>
            <nav
              aria-label="Edit media sections"
              role="tablist"
              className="admin-tabs"
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                const visibleTabs = EDIT_TABS.filter((tab) =>
                  isTabVisibleForType(tab, titleRecord.type),
                );
                const currentIndex = visibleTabs.findIndex((t) => t.id === activeTab);
                const dir = e.key === "ArrowRight" ? 1 : -1;
                const nextIndex = (currentIndex + dir + visibleTabs.length) % visibleTabs.length;
                const nextTab = visibleTabs[nextIndex]!;
                setActiveTab(nextTab.id);
                document.getElementById(`tab-${nextTab.id}`)?.focus();
              }}
            >
              {EDIT_TABS.filter((tab) => isTabVisibleForType(tab, titleRecord.type)).map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={selected}
                    aria-controls={`panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    className="admin-tab"
                    data-active={selected ? "true" : "false"}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            {activeTab === "metadata" ? (
              <section
                id="panel-metadata"
                role="tabpanel"
                aria-labelledby="tab-metadata"
                className="td-card"
              >
                <Card title={`Metadata (v${titleRecord.version ?? 1})`}>
                  <form onSubmit={(e) => void handleUpdateTitle(e)} className="admin-stack-lg">
                    {/* ROW 1: two columns — core fields | portrait & landscape artwork */}
                    <div className="admin-form-grid-2" style={{ alignItems: "start" }}>
                      <div className="admin-stack-md">
                        <Input
                          label={
                            editType === "season"
                              ? "Season Name *"
                              : editType === "episode"
                                ? "Episode Title *"
                                : "Title *"
                          }
                          name="editTitle"
                          value={editTitleText}
                          onChange={(e) => setEditTitleText(e.target.value)}
                          required
                        />
                        <Input
                          label="Author"
                          name="metaAuthor"
                          value={metaAuthor}
                          onChange={(e) => setMetaAuthor(e.target.value)}
                        />
                        <div className="admin-form-grid-2">
                          <label htmlFor="edit-title-type" className="td-field">
                            <span className="td-label">Type</span>
                            <select
                              id="edit-title-type"
                              className="td-input"
                              value={editType}
                              onChange={(e) => setEditType(e.target.value as TitleType)}
                            >
                              {mediaLibraryForType(titleRecord.type).types.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label htmlFor="edit-status-readonly" className="td-field">
                            <span className="td-label">Status</span>
                            <select
                              id="edit-status-readonly"
                              className="td-input"
                              value={titleRecord.editorialStatus ?? "draft"}
                              disabled
                              title="Editorial status changes in the Publishing & WF-001 tab"
                            >
                              <option value={titleRecord.editorialStatus ?? "draft"}>
                                {titleRecord.editorialStatus ?? "draft"}
                              </option>
                            </select>
                          </label>
                        </div>
                        <Input
                          label="Slug *"
                          name="editSlug"
                          value={editSlug}
                          onChange={(e) => setEditSlug(e.target.value)}
                          required
                        />
                        <label htmlFor="edit-synopsis" className="td-field">
                          <span className="td-label">
                            {editType === "series"
                              ? "TV Show Description"
                              : editType === "season"
                                ? "Season Description"
                                : editType === "episode"
                                  ? "Episode Synopsis"
                                  : "Description"}
                          </span>
                          <textarea
                            id="edit-synopsis"
                            className="td-input"
                            rows={4}
                            value={editSynopsis}
                            onChange={(e) => setEditSynopsis(e.target.value)}
                          />
                        </label>
                        {editType !== "season" ? (
                          <label htmlFor="meta-excerpt" className="td-field">
                            <span className="td-label">
                              {editType === "episode" ? "Episode Excerpt" : "Excerpt"}
                            </span>
                            <textarea
                              id="meta-excerpt"
                              className="td-input"
                              rows={2}
                              value={metaExcerpt}
                              onChange={(e) => setMetaExcerpt(e.target.value)}
                            />
                          </label>
                        ) : null}
                      </div>

                      <div className="admin-stack-md">
                        <div className="td-field">
                          <span className="td-label">Portrait poster</span>
                          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                            {metaPosterUrl.trim() && isDisplayableUrl(metaPosterUrl) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={metaPosterUrl}
                                alt="Portrait poster preview"
                                style={{
                                  width: 110,
                                  height: 160,
                                  objectFit: "cover",
                                  borderRadius: 8,
                                  flexShrink: 0,
                                }}
                              />
                            ) : (
                              <span
                                aria-hidden="true"
                                style={{
                                  width: 110,
                                  height: 160,
                                  borderRadius: 8,
                                  display: "grid",
                                  placeItems: "center",
                                  background: "rgba(255,255,255,0.08)",
                                  fontSize: "0.75rem",
                                  color: "var(--text-muted)",
                                  flexShrink: 0,
                                }}
                              >
                                No poster
                              </span>
                            )}
                            <div className="admin-stack-sm" style={{ flex: 1, minWidth: 0 }}>
                              <Input
                                label="Portrait URL"
                                name="metaPosterUrl"
                                value={metaPosterUrl}
                                onChange={(e) => setMetaPosterUrl(e.target.value)}
                                placeholder="https://…/poster.jpg"
                              />
                              <Input
                                label="Card thumbnail URL (optional)"
                                name="metaThumbnailUrl"
                                value={metaThumbnailUrl}
                                onChange={(e) => setMetaThumbnailUrl(e.target.value)}
                                placeholder="Defaults to poster/backdrop"
                              />
                            </div>
                          </div>
                        </div>
                        <div className="td-field">
                          <span className="td-label">Landscape backdrop</span>
                          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                            {metaBackdropUrl.trim() && isDisplayableUrl(metaBackdropUrl) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={metaBackdropUrl}
                                alt="Landscape backdrop preview"
                                style={{
                                  width: 200,
                                  height: 112,
                                  objectFit: "cover",
                                  borderRadius: 8,
                                  flexShrink: 0,
                                }}
                              />
                            ) : (
                              <span
                                aria-hidden="true"
                                style={{
                                  width: 200,
                                  height: 112,
                                  borderRadius: 8,
                                  display: "grid",
                                  placeItems: "center",
                                  background: "rgba(255,255,255,0.08)",
                                  fontSize: "0.75rem",
                                  color: "var(--text-muted)",
                                  flexShrink: 0,
                                }}
                              >
                                No backdrop
                              </span>
                            )}
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <Input
                                label="Landscape URL"
                                name="metaBackdropUrl"
                                value={metaBackdropUrl}
                                onChange={(e) => setMetaBackdropUrl(e.target.value)}
                                placeholder="https://…/backdrop.jpg"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* ROW 2: category list + category edit form */}
                    <div
                      className="admin-form-grid-2"
                      style={{ alignItems: "start", marginTop: 8 }}
                      data-testid="metadata-categories"
                    >
                      <div className="admin-stack-sm" role="tablist" aria-label="Metadata categories">
                        {META_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            className="admin-tab"
                            data-active={metaCategory === cat.id ? "true" : "false"}
                            style={{
                              width: "100%",
                              justifyContent: "space-between",
                              display: "flex",
                              alignItems: "center",
                            }}
                            onClick={() => setMetaCategory(cat.id)}
                          >
                            <span>{cat.label}</span>
                            {cat.id === "advertisement" ? (
                              <BadgeTag tone={adsEnabled ? "success" : "neutral"}>
                                {adsEnabled ? "On" : "Off"}
                              </BadgeTag>
                            ) : cat.id !== "additional" ? (
                              <BadgeTag tone="neutral">{metaCategoryCounts[cat.id]}</BadgeTag>
                            ) : null}
                          </button>
                        ))}
                      </div>

                      <div
                        className="td-card"
                        style={{ padding: 14, display: "grid", gap: 12 }}
                        data-testid={`metadata-category-${metaCategory}`}
                      >
                        {metaCategory === "recommended" ? (
                          <div className="admin-stack-md">
                            <strong>Recommended Movies</strong>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                              {editRelatedTitleIds.length === 0 ? (
                                <span className="admin-muted-small">No recommended titles yet.</span>
                              ) : (
                                editRelatedTitleIds.map((id) => (
                                  <BadgeTag key={id} tone="info">
                                    {titleNameById.get(id) ?? id}{" "}
                                    <button
                                      type="button"
                                      aria-label={`Remove ${titleNameById.get(id) ?? id}`}
                                      onClick={() => removeRelatedTitle(id)}
                                      style={{
                                        border: "none",
                                        background: "transparent",
                                        color: "inherit",
                                        cursor: "pointer",
                                        padding: 0,
                                        marginLeft: 4,
                                      }}
                                    >
                                      ×
                                    </button>
                                  </BadgeTag>
                                ))
                              )}
                            </div>
                            <input
                              aria-label="Search movie titles"
                              className="td-input"
                              placeholder="Type a movie title to search…"
                              value={recommendedQuery}
                              onChange={(e) => setRecommendedQuery(e.target.value)}
                            />
                            {recommendedQuery.trim() ? (
                              recommendedSuggestions.length === 0 ? (
                                <span className="admin-muted-small">No matching titles.</span>
                              ) : (
                                <ul className="admin-clean-list">
                                  {recommendedSuggestions.map((t) => (
                                    <li key={t.id} className="admin-clean-list-row">
                                      <span>
                                        <strong>{t.title}</strong>{" "}
                                        <span className="admin-muted-small">{t.type}</span>
                                      </span>
                                      <Button variant="secondary" onClick={() => addRelatedTitle(t.id)}>
                                        Add
                                      </Button>
                                    </li>
                                  ))}
                                </ul>
                              )
                            ) : null}
                          </div>
                        ) : null}

                        {metaCategory === "cast" ? (
                          <div className="admin-stack-md">
                            <strong>Cast</strong>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                              {castMembers.length === 0 ? (
                                <span className="admin-muted-small">No cast members yet.</span>
                              ) : (
                                castMembers.map((m) => (
                                  <BadgeTag key={`${m.name}:${m.role}`} tone="neutral">
                                    {m.name} ({m.role}){" "}
                                    <button
                                      type="button"
                                      aria-label={`Remove ${m.name}`}
                                      onClick={() => removeCastCrewMember(m)}
                                      style={{
                                        border: "none",
                                        background: "transparent",
                                        color: "inherit",
                                        cursor: "pointer",
                                        padding: 0,
                                        marginLeft: 4,
                                      }}
                                    >
                                      ×
                                    </button>
                                  </BadgeTag>
                                ))
                              )}
                            </div>
                            <input
                              aria-label="Search persons for cast"
                              className="td-input"
                              placeholder="Search person directory…"
                              value={castQuery}
                              onChange={(e) => setCastQuery(e.target.value)}
                            />
                            {personResults.length > 0 ? (
                              <ul className="admin-clean-list">
                                {personResults.map((p) => (
                                  <li key={p.id} className="admin-clean-list-row">
                                    <span>
                                      <strong>{p.name}</strong>{" "}
                                      {p.knownAs ? (
                                        <span className="admin-muted-small">{p.knownAs}</span>
                                      ) : null}
                                    </span>
                                    <Button variant="secondary" onClick={() => addCastPerson(p)}>
                                      Add to Cast
                                    </Button>
                                  </li>
                                ))}
                              </ul>
                            ) : castQuery.trim() ? (
                              <span className="admin-muted-small">No matching persons.</span>
                            ) : null}
                          </div>
                        ) : null}

                        {metaCategory === "crew" ? (
                          <div className="admin-stack-md">
                            <strong>Crew</strong>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                              {crewMembers.length === 0 ? (
                                <span className="admin-muted-small">No crew members yet.</span>
                              ) : (
                                crewMembers.map((m) => (
                                  <BadgeTag key={`${m.name}:${m.role}`} tone="info">
                                    {m.name} ({m.role}){" "}
                                    <button
                                      type="button"
                                      aria-label={`Remove ${m.name}`}
                                      onClick={() => removeCastCrewMember(m)}
                                      style={{
                                        border: "none",
                                        background: "transparent",
                                        color: "inherit",
                                        cursor: "pointer",
                                        padding: 0,
                                        marginLeft: 4,
                                      }}
                                    >
                                      ×
                                    </button>
                                  </BadgeTag>
                                ))
                              )}
                            </div>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                              <label htmlFor="crew-role-input" className="td-field" style={{ maxWidth: 200 }}>
                                <span className="td-label">Role</span>
                                <input
                                  id="crew-role-input"
                                  className="td-input"
                                  value={crewRoleInput}
                                  onChange={(e) => setCrewRoleInput(e.target.value)}
                                  placeholder="Director"
                                />
                              </label>
                              <label htmlFor="crew-person-search" className="td-field" style={{ flex: 1, minWidth: 200 }}>
                                <span className="td-label">Search person</span>
                                <input
                                  id="crew-person-search"
                                  className="td-input"
                                  placeholder="Search person directory…"
                                  value={crewQuery}
                                  onChange={(e) => setCrewQuery(e.target.value)}
                                />
                              </label>
                            </div>
                            {personResults.length > 0 ? (
                              <ul className="admin-clean-list">
                                {personResults.map((p) => (
                                  <li key={p.id} className="admin-clean-list-row">
                                    <span>
                                      <strong>{p.name}</strong>
                                    </span>
                                    <Button variant="secondary" onClick={() => addCrewPerson(p)}>
                                      Add to Crew
                                    </Button>
                                  </li>
                                ))}
                              </ul>
                            ) : crewQuery.trim() ? (
                              <span className="admin-muted-small">No matching persons.</span>
                            ) : null}
                          </div>
                        ) : null}

                        {metaCategory === "categories" ? (
                          <div className="admin-stack-md">
                            <strong>Categories</strong>
                            <label htmlFor="meta-category" className="td-field">
                              <span className="td-label">Category</span>
                              <select
                                id="meta-category"
                                className="td-input"
                                value={metaCategoryId}
                                onChange={(e) => setMetaCategoryId(e.target.value)}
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
                          </div>
                        ) : null}

                        {metaCategory === "collections" ? (
                          <div className="admin-stack-md">
                            <strong>Collections</strong>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                              {metaCollectionIds.length === 0 ? (
                                <span className="admin-muted-small">No collections selected.</span>
                              ) : (
                                metaCollectionIds.map((id) => (
                                  <BadgeTag key={id} tone="info">
                                    {collectionNameById.get(id) ?? id}{" "}
                                    <button
                                      type="button"
                                      aria-label={`Remove collection ${collectionNameById.get(id) ?? id}`}
                                      onClick={() => toggleCollection(id)}
                                      style={{
                                        border: "none",
                                        background: "transparent",
                                        color: "inherit",
                                        cursor: "pointer",
                                        padding: 0,
                                        marginLeft: 4,
                                      }}
                                    >
                                      ×
                                    </button>
                                  </BadgeTag>
                                ))
                              )}
                            </div>
                            <input
                              aria-label="Search collections"
                              className="td-input"
                              placeholder="Search collections…"
                              value={collectionQuery}
                              onChange={(e) => setCollectionQuery(e.target.value)}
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
                              {filteredCollections.length === 0 ? (
                                <span className="admin-muted-small">
                                  No collections found.{" "}
                                  <Link
                                    href={`/content/collections${taxonomyFromQuery}`}
                                    style={{ textDecoration: "underline" }}
                                  >
                                    Manage collections
                                  </Link>
                                </span>
                              ) : (
                                filteredCollections.map((c) => (
                                  <label
                                    key={c.id}
                                    className="admin-checkbox-label"
                                    style={{ display: "flex" }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={metaCollectionIds.includes(c.id)}
                                      onChange={() => toggleCollection(c.id)}
                                    />
                                    <span>
                                      {c.title}{" "}
                                      <span className="admin-muted-small">
                                        ({c.slug} · {c.kind})
                                      </span>
                                    </span>
                                  </label>
                                ))
                              )}
                            </div>
                          </div>
                        ) : null}

                        {metaCategory === "genres" ? (
                          <div className="admin-stack-md">
                            <strong>Genres</strong>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                              {editGenres.length === 0 ? (
                                <span className="admin-muted-small">No genres yet.</span>
                              ) : (
                                editGenres.map((g) => (
                                  <BadgeTag key={g} tone="neutral">
                                    {g}{" "}
                                    <button
                                      type="button"
                                      aria-label={`Remove genre ${g}`}
                                      onClick={() => removeGenre(g)}
                                      style={{
                                        border: "none",
                                        background: "transparent",
                                        color: "inherit",
                                        cursor: "pointer",
                                        padding: 0,
                                        marginLeft: 4,
                                      }}
                                    >
                                      ×
                                    </button>
                                  </BadgeTag>
                                ))
                              )}
                            </div>
                            <input
                              aria-label="Search genres"
                              className="td-input"
                              placeholder="Search genres…"
                              value={genreQuery}
                              onChange={(e) => setGenreQuery(e.target.value)}
                            />
                            {genreSuggestions.length > 0 ? (
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                {genreSuggestions.map((g) => (
                                  <button
                                    key={g}
                                    type="button"
                                    className="admin-header-chip-btn"
                                    onClick={() => addGenre(g)}
                                  >
                                    + {g}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <span className="admin-muted-small">
                                No managed genres available.{" "}
                                <Link
                                  href={`/content/genres${taxonomyFromQuery}`}
                                  style={{ textDecoration: "underline" }}
                                >
                                  Manage genres
                                </Link>
                              </span>
                            )}
                            <span className="admin-muted-small">
                              Genres are created on the{" "}
                              <Link
                                href={`/content/genres${taxonomyFromQuery}`}
                                style={{ textDecoration: "underline" }}
                              >
                                Genres
                              </Link>{" "}
                              page; here you only assign existing genres.
                            </span>
                          </div>
                        ) : null}

                        {metaCategory === "tags" ? (
                          <div className="admin-stack-md">
                            <strong>Tags</strong>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                              {metaTagIds.length === 0 ? (
                                <span className="admin-muted-small">No tags selected.</span>
                              ) : (
                                metaTagIds.map((id) => (
                                  <BadgeTag key={id} tone="info">
                                    #{tagNameById.get(id) ?? id}{" "}
                                    <button
                                      type="button"
                                      aria-label={`Remove tag ${tagNameById.get(id) ?? id}`}
                                      onClick={() => toggleTag(id)}
                                      style={{
                                        border: "none",
                                        background: "transparent",
                                        color: "inherit",
                                        cursor: "pointer",
                                        padding: 0,
                                        marginLeft: 4,
                                      }}
                                    >
                                      ×
                                    </button>
                                  </BadgeTag>
                                ))
                              )}
                            </div>
                            <input
                              aria-label="Search tags"
                              className="td-input"
                              placeholder="Search Tag page…"
                              value={tagQuery}
                              onChange={(e) => setTagQuery(e.target.value)}
                            />
                            <div
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 6,
                                maxHeight: 160,
                                overflowY: "auto",
                              }}
                            >
                              {filteredTags.length === 0 ? (
                                <span className="admin-muted-small">
                                  No tags found.{" "}
                                  <Link
                                    href={`/content/tags${taxonomyFromQuery}`}
                                    style={{ textDecoration: "underline" }}
                                  >
                                    Manage tags
                                  </Link>
                                </span>
                              ) : (
                                filteredTags.map((t) => (
                                  <button
                                    key={t.id}
                                    type="button"
                                    className="admin-header-chip-btn"
                                    data-active={metaTagIds.includes(t.id) ? "true" : "false"}
                                    aria-pressed={metaTagIds.includes(t.id)}
                                    onClick={() => toggleTag(t.id)}
                                  >
                                    {metaTagIds.includes(t.id) ? "✓ " : "+ "}
                                    {t.name}
                                  </button>
                                ))
                              )}
                            </div>
                          </div>
                        ) : null}

                        {metaCategory === "additional" ? (
                          <div className="admin-form-grid-2">
                            <label htmlFor="meta-seo-description" className="td-field admin-col-span-2">
                              <span className="td-label">SEO description</span>
                              <textarea
                                id="meta-seo-description"
                                className="td-input"
                                rows={2}
                                value={metaSeoDescription}
                                onChange={(e) => setMetaSeoDescription(e.target.value)}
                              />
                            </label>
                            <Input
                              label="Trailer link"
                              name="metaTrailerUrl"
                              value={metaTrailerUrl}
                              onChange={(e) => setMetaTrailerUrl(e.target.value)}
                              placeholder="https://…/trailer.mp4"
                            />
                            <Input
                              label="View count"
                              name="metaViewCount"
                              value={metaViewCount}
                              onChange={(e) => setMetaViewCount(e.target.value)}
                              placeholder="0"
                            />
                            <Input
                              label="IMDb ID (manual)"
                              name="metaImdbId"
                              value={metaImdbId}
                              onChange={(e) => setMetaImdbId(e.target.value)}
                              placeholder="tt0133093"
                            />
                            <Input
                              label="TMDb ID"
                              name="metaTmdbId"
                              value={metaTmdbId}
                              onChange={(e) => setMetaTmdbId(e.target.value)}
                              placeholder="1399"
                            />
                            <Input
                              label={editType === "season" ? "Season Year" : "Release Year"}
                              name="metaYear"
                              type="number"
                              value={metaYear}
                              onChange={(e) => setMetaYear(e.target.value)}
                              placeholder="2025"
                            />
                            <Input
                              label="IMDb Rating (1–10)"
                              name="metaRating"
                              type="number"
                              value={metaRating}
                              onChange={(e) => setMetaRating(e.target.value)}
                              placeholder="8.5"
                            />
                            <label htmlFor="meta-release-date" className="td-field">
                              <span className="td-label">
                                {editType === "season" || editType === "episode"
                                  ? "Air date"
                                  : "Release date"}
                              </span>
                              <input
                                id="meta-release-date"
                                type="date"
                                className="td-input"
                                value={metaReleaseDate}
                                onChange={(e) => setMetaReleaseDate(e.target.value)}
                              />
                            </label>
                            {editType === "series" ? (
                              <>
                                <label htmlFor="meta-last-air-date" className="td-field">
                                  <span className="td-label">Last air date</span>
                                  <input
                                    id="meta-last-air-date"
                                    type="date"
                                    className="td-input"
                                    value={metaLastAirDate}
                                    onChange={(e) => setMetaLastAirDate(e.target.value)}
                                  />
                                </label>
                                <Input
                                  label="Networks (comma-separated)"
                                  name="metaNetworksText"
                                  value={metaNetworksText}
                                  onChange={(e) => setMetaNetworksText(e.target.value)}
                                  placeholder="HBO, Netflix"
                                />
                                <label className="admin-checkbox-label">
                                  <input
                                    type="checkbox"
                                    checked={metaInProduction}
                                    onChange={(e) => setMetaInProduction(e.target.checked)}
                                  />
                                  <span>In production</span>
                                </label>
                              </>
                            ) : null}
                            {editType === "series" || editType === "season" ? (
                              <Input
                                label="Censor rating"
                                name="metaCensorRatingAdditional"
                                value={metaCensorRating}
                                onChange={(e) => setMetaCensorRating(e.target.value)}
                                placeholder="TV-MA"
                              />
                            ) : null}
                            {editType === "episode" ? (
                              <Input
                                label="Episode runtime (minutes)"
                                name="metaEpisodeRuntimeAdditional"
                                type="number"
                                value={metaRuntimeMinutes}
                                onChange={(e) => setMetaRuntimeMinutes(e.target.value)}
                                placeholder="45"
                              />
                            ) : null}
                            <label htmlFor="meta-related-products" className="td-field admin-col-span-2">
                              <span className="td-label">Related products (comma-separated IDs)</span>
                              <input
                                id="meta-related-products"
                                className="td-input"
                                value={metaRelatedProductsText}
                                onChange={(e) => setMetaRelatedProductsText(e.target.value)}
                                placeholder="prod-1, prod-2"
                              />
                            </label>
                            <label className="admin-checkbox-label">
                              <input
                                type="checkbox"
                                checked={notificationEnabled}
                                onChange={(e) => setNotificationEnabled(e.target.checked)}
                              />
                              <span>Notification</span>
                            </label>
                            <label className="admin-checkbox-label">
                              <input
                                type="checkbox"
                                checked={upcoming}
                                onChange={(e) => setUpcoming(e.target.checked)}
                              />
                              <span>Upcoming</span>
                            </label>
                            {editType === "season" || editType === "episode" ? (
                              <>
                                <label htmlFor="meta-parent-select" className="td-field admin-col-span-2">
                                  <span className="td-label">
                                    {editType === "season" ? "Parent TV Series" : "Parent Season"}
                                  </span>
                                  <select
                                    id="meta-parent-select"
                                    className="td-input"
                                    value={editParentId}
                                    onChange={(e) => setEditParentId(e.target.value)}
                                  >
                                    <option value="">Select parent…</option>
                                    {catalogTitles
                                      .filter((t) =>
                                        editType === "season"
                                          ? t.type === "series"
                                          : t.type === "season" || t.type === "series",
                                      )
                                      .map((t) => (
                                        <option key={t.id} value={t.id}>
                                          {t.title} ({t.type})
                                        </option>
                                      ))}
                                  </select>
                                </label>
                                <Input
                                  label="Season number"
                                  name="editSeasonNumber"
                                  type="number"
                                  value={metaSeasonNumber}
                                  onChange={(e) => setMetaSeasonNumber(e.target.value)}
                                  placeholder="1"
                                />
                                {editType === "episode" ? (
                                  <Input
                                    label="Episode number"
                                    name="editEpisodeNumber"
                                    type="number"
                                    value={metaEpisodeNumber}
                                    onChange={(e) => setMetaEpisodeNumber(e.target.value)}
                                    placeholder="1"
                                  />
                                ) : null}
                              </>
                            ) : null}
                            {editType === "live_tv" ? (
                              <>
                                <Input
                                  label="Live stream URL"
                                  name="editStreamUrl"
                                  value={streamUrl}
                                  onChange={(e) => setStreamUrl(e.target.value)}
                                  placeholder="https://…/playlist.m3u8"
                                />
                                <Input
                                  label="Channel number"
                                  name="editChannelNumber"
                                  value={channelNumber}
                                  onChange={(e) => setChannelNumber(e.target.value)}
                                  placeholder="e.g. 101"
                                />
                              </>
                            ) : null}
                            <Input
                              label="Maturity rating"
                              name="editMaturityRating"
                              value={editMaturity}
                              onChange={(e) => setEditMaturity(e.target.value)}
                              placeholder="pg13"
                            />
                          </div>
                        ) : null}

                        {metaCategory === "advertisement" ? (
                          <div className="admin-stack-md">
                            <strong>Advertisement</strong>
                            <label className="admin-checkbox-label">
                              <input
                                type="checkbox"
                                checked={adsEnabled}
                                onChange={(e) => setAdsEnabled(e.target.checked)}
                              />
                              <span>Advertisement enabled for this title</span>
                            </label>
                            <span className="admin-muted-small">
                              When enabled, ad slots may be served around playback for this title.
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="admin-edit-footer">
                      <Link
                        href={mediaLibraryForType(titleRecord.type).route}
                        className="admin-header-chip-btn"
                      >
                        Cancel
                      </Link>
                      <Button type="submit" loading={busy} hint="Persist metadata changes">
                        Save Title Changes
                      </Button>
                    </div>
                  </form>
                </Card>
              </section>
            ) : null}

            {activeTab === "seasons" && titleRecord.type === "series" ? (
              <section
                id="panel-seasons"
                role="tabpanel"
                aria-labelledby="tab-seasons"
              >
                <TvHierarchyPanel
                  seriesId={titleRecord.id}
                  seriesSlug={titleRecord.slug}
                  seriesTitle={titleRecord.title}
                  maturityRating={titleRecord.maturityRating}
                />
              </section>
            ) : null}

            {activeTab === "season_episodes" && titleRecord.type === "season" ? (
              <section
                id="panel-season_episodes"
                role="tabpanel"
                aria-labelledby="tab-season_episodes"
              >
                <SeasonEpisodesPanel
                  seasonId={titleRecord.id}
                  seasonSlug={titleRecord.slug}
                  seasonTitle={titleRecord.title}
                  seasonNumber={titleRecord.seasonNumber ?? titleRecord.metadata?.seasonNumber ?? 1}
                  maturityRating={titleRecord.maturityRating}
                />
              </section>
            ) : null}

            {activeTab === "assets" ? (
              <section
                id="panel-assets"
                role="tabpanel"
                aria-labelledby="tab-assets"
                className="td-card"
              >
                <Card title={`Media Assets & Quality: ${titleRecord.title}`}>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(200px, 0.55fr) minmax(0, 1.45fr)",
                      gap: 16,
                      alignItems: "start",
                    }}
                    data-testid="assets-pane-layout"
                  >
                    <div className="admin-stack-sm" role="tablist" aria-label="Media asset sections">
                      {ASSET_SECTIONS.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className="admin-tab"
                          data-active={activeAssetSection === s.id ? "true" : "false"}
                          style={{ width: "100%", textAlign: "left" }}
                          onClick={() => setActiveAssetSection(s.id)}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>

                    <div className="td-card" style={{ padding: 14, display: "grid", gap: 12 }}>
                      {activeAssetSection === "general" ? (
                        <div className="admin-stack-md" data-testid="assets-section-general">
                          <strong>General</strong>
                          <div className="td-field">
                            <span className="td-label">Source options</span>
                            <div className="admin-stack-sm" role="radiogroup" aria-label="Source options">
                              {(["upload", "embed", "url"] as const).map((mode) => (
                                <label key={mode} className="admin-checkbox-label">
                                  <input
                                    type="radio"
                                    name="asset-source-mode"
                                    value={mode}
                                    checked={assetSourceMode === mode}
                                    onChange={() => setAssetSourceMode(mode)}
                                  />
                                  <span>
                                    {mode === "upload" ? "Upload" : mode === "embed" ? "Embed" : "Url"}
                                  </span>
                                </label>
                              ))}
                            </div>
                          </div>
                          {assetSourceMode !== "upload" ? (
                            <>
                              <label htmlFor="general-source-url" className="td-field">
                                <span className="td-label">
                                  {assetSourceMode === "embed" ? "Embed URL / code" : "Link URL"}
                                </span>
                                <input
                                  id="general-source-url"
                                  className="td-input"
                                  value={generalUrl}
                                  onChange={(e) => setGeneralUrl(e.target.value)}
                                  placeholder="https://…"
                                />
                              </label>
                              <label className="admin-checkbox-label">
                                <input
                                  type="checkbox"
                                  checked={generalAffiliate}
                                  onChange={(e) => setGeneralAffiliate(e.target.checked)}
                                />
                                <span>Is it Affiliate url?</span>
                              </label>
                            </>
                          ) : null}
                          <div className="admin-form-grid-2">
                            <Input
                              label="Movie duration (minutes)"
                              name="metaRuntimeMinutes"
                              value={metaRuntimeMinutes}
                              onChange={(e) => setMetaRuntimeMinutes(e.target.value)}
                              placeholder="136"
                            />
                            <Input
                              label="Censor rating"
                              name="metaCensorRating"
                              value={metaCensorRating}
                              onChange={(e) => setMetaCensorRating(e.target.value)}
                              placeholder="U / PG / A"
                            />
                          </div>
                          <div className="td-field">
                            <span className="td-label">Languages</span>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
                              {metaLanguages.length === 0 ? (
                                <span className="admin-muted-small">No languages yet.</span>
                              ) : (
                                metaLanguages.map((lang) => (
                                  <BadgeTag key={lang} tone="neutral">
                                    {lang}{" "}
                                    <button
                                      type="button"
                                      aria-label={`Remove language ${lang}`}
                                      onClick={() =>
                                        setMetaLanguages((prev) => prev.filter((l) => l !== lang))
                                      }
                                      style={{
                                        border: "none",
                                        background: "transparent",
                                        color: "inherit",
                                        cursor: "pointer",
                                        padding: 0,
                                        marginLeft: 4,
                                      }}
                                    >
                                      ×
                                    </button>
                                  </BadgeTag>
                                ))
                              )}
                            </div>
                            <div style={{ display: "flex", gap: 8 }}>
                              <input
                                aria-label="Add language"
                                className="td-input"
                                value={languageInput}
                                onChange={(e) => setLanguageInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    addLanguage();
                                  }
                                }}
                                placeholder="e.g. English, Hindi"
                              />
                              <Button variant="secondary" onClick={addLanguage}>
                                Add
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : null}

                      {activeAssetSection === "video" ? (
                        <div className="admin-stack-md" data-testid="assets-section-video">
                          <strong>Video Sources</strong>
                          {videoSources.length === 0 ? (
                            <span className="admin-muted-small">No additional video sources yet.</span>
                          ) : (
                            <ul className="admin-clean-list">
                              {videoSources.map((v) => (
                                <li key={v.id} className="admin-clean-list-row" style={{ alignItems: "flex-start" }}>
                                  <div style={{ display: "grid", gap: 2, minWidth: 0 }}>
                                    <strong>{v.name}</strong>
                                    <code style={{ fontSize: "0.78rem", wordBreak: "break-all" }}>{v.url}</code>
                                    <span className="admin-muted-small">
                                      {[
                                        v.language,
                                        v.quality,
                                        v.dateAdded,
                                        v.isAffiliate ? "affiliate" : "",
                                      ]
                                        .filter(Boolean)
                                        .join(" · ")}
                                    </span>
                                    {v.downloadUrl ? (
                                      <span className="admin-muted-small">Download: {v.downloadUrl}</span>
                                    ) : null}
                                  </div>
                                  <Button
                                    variant="ghost"
                                    onClick={() =>
                                      setVideoSources((prev) => prev.filter((x) => x.id !== v.id))
                                    }
                                  >
                                    Remove
                                  </Button>
                                </li>
                              ))}
                            </ul>
                          )}
                          <form onSubmit={handleAddVideoSource} className="admin-form-grid-2">
                            <Input
                              label="Name *"
                              name="vsName"
                              value={vsName}
                              onChange={(e) => setVsName(e.target.value)}
                              placeholder="1080p Web-DL"
                            />
                            <Input
                              label="URL *"
                              name="vsUrl"
                              value={vsUrl}
                              onChange={(e) => setVsUrl(e.target.value)}
                              placeholder="https://…/stream.m3u8"
                            />
                            <Input
                              label="Language"
                              name="vsLanguage"
                              value={vsLanguage}
                              onChange={(e) => setVsLanguage(e.target.value)}
                              placeholder="English"
                            />
                            <Input
                              label="Quality"
                              name="vsQuality"
                              value={vsQuality}
                              onChange={(e) => setVsQuality(e.target.value)}
                              placeholder="1080p"
                            />
                            <label htmlFor="vs-date-added" className="td-field">
                              <span className="td-label">Date added</span>
                              <input
                                id="vs-date-added"
                                type="date"
                                className="td-input"
                                value={vsDateAdded}
                                onChange={(e) => setVsDateAdded(e.target.value)}
                              />
                            </label>
                            <Input
                              label="Download URL"
                              name="vsDownloadUrl"
                              value={vsDownloadUrl}
                              onChange={(e) => setVsDownloadUrl(e.target.value)}
                              placeholder="https://…/download.mp4"
                            />
                            <label className="admin-checkbox-label admin-col-span-2">
                              <input
                                type="checkbox"
                                checked={vsAffiliate}
                                onChange={(e) => setVsAffiliate(e.target.checked)}
                              />
                              <span>Affiliate link</span>
                            </label>
                            <div className="admin-col-span-2">
                              <Button type="submit" variant="secondary">
                                + Add Video Source
                              </Button>
                            </div>
                          </form>
                          {assetsByKind(["video_source"]).length > 0 ? (
                            <div className="td-field">
                              <span className="td-label">Uploaded storage assets</span>
                              <ul className="admin-clean-list">
                                {assetsByKind(["video_source"]).map((a) => (
                                  <li key={a.id} className="admin-clean-list-row">
                                    <span>
                                      <strong>{a.kind}</strong> · {a.storageKey} · {a.processingStatus}
                                      {a.durationSeconds ? ` · ${a.durationSeconds}s` : ""}
                                    </span>
                                    <BadgeTag tone={a.processingStatus === "ready" ? "success" : "info"}>
                                      {a.processingStatus}
                                    </BadgeTag>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {(["audio", "subtitles"] as const).map((section) => {
                        const isAudio = section === "audio";
                        const kind = isAudio ? "audio" : "subtitle";
                        const list = isAudio ? audioSources : subtitleSources;
                        const label = isAudio ? "Audio Sources" : "Subtitles";
                        const uploadedKindOptions: AssetKindOption[] = [kind];
                        return activeAssetSection === section ? (
                          <div key={section} className="admin-stack-md" data-testid={`assets-section-${section}`}>
                            <strong>{label}</strong>
                            {list.length === 0 ? (
                              <span className="admin-muted-small">No {section} added yet.</span>
                            ) : (
                              <div className="admin-stack-md">
                                {list.map((s) => (
                                  <div
                                    key={s.id}
                                    style={{
                                      display: "flex",
                                      gap: 8,
                                      alignItems: "center",
                                      flexWrap: "wrap",
                                      borderBottom: "1px solid var(--border)",
                                      paddingBottom: 8,
                                    }}
                                  >
                                    <input
                                      aria-label={`${label} label`}
                                      className="td-input"
                                      placeholder="Label (e.g. English)"
                                      value={s.label}
                                      onChange={(e) =>
                                        updateUploadSource(kind, s.id, { label: e.target.value })
                                      }
                                      style={{ maxWidth: 200 }}
                                    />
                                    <input
                                      aria-label={`Upload ${kind} file`}
                                      type="file"
                                      className="td-input"
                                      disabled={uploadingAsset}
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) void handleUploadSourceFile(kind, s.id, file);
                                      }}
                                      style={{ maxWidth: 240 }}
                                    />
                                    <span className="admin-muted-small" style={{ flex: 1, minWidth: 120 }}>
                                      {s.fileName ?? s.storageKey ?? "No file uploaded"}
                                    </span>
                                    <Button
                                      variant="ghost"
                                      onClick={() => removeUploadSource(kind, s.id)}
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
                                onClick={() => handleAddUploadSource(kind)}
                              >
                                + Add {isAudio ? "Audio Source" : "Subtitle"}
                              </Button>
                            </div>
                            {assetsByKind(uploadedKindOptions).length > 0 ? (
                              <div className="td-field">
                                <span className="td-label">Uploaded storage assets</span>
                                <ul className="admin-clean-list">
                                  {assetsByKind(uploadedKindOptions).map((a) => (
                                    <li key={a.id} className="admin-clean-list-row">
                                      <span>
                                        <strong>{a.kind}</strong> · {a.storageKey} · {a.processingStatus}
                                      </span>
                                      <BadgeTag tone={a.processingStatus === "ready" ? "success" : "info"}>
                                        {a.processingStatus}
                                      </BadgeTag>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ) : null}
                          </div>
                        ) : null;
                      })}

                      {activeAssetSection === "artwork" ? (
                        <div className="admin-stack-md" data-testid="assets-section-artwork">
                          <strong>Posters / Backdrops / TV Artworks</strong>
                          {artworkSources.length === 0 ? (
                            <span className="admin-muted-small">No artwork sources yet.</span>
                          ) : (
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
                                gap: 10,
                              }}
                            >
                              {artworkSources.map((a) => (
                                <div
                                  key={a.id}
                                  className="td-card"
                                  style={{ padding: 8, display: "grid", gap: 6 }}
                                >
                                  {isDisplayableUrl(a.url) ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={a.url}
                                      alt={a.label || a.kind}
                                      style={{
                                        width: "100%",
                                        height: 100,
                                        objectFit: "cover",
                                        borderRadius: 6,
                                      }}
                                    />
                                  ) : (
                                    <span
                                      className="admin-muted-small"
                                      style={{
                                        height: 100,
                                        display: "grid",
                                        placeItems: "center",
                                        background: "rgba(255,255,255,0.06)",
                                        borderRadius: 6,
                                        wordBreak: "break-all",
                                        padding: 4,
                                      }}
                                    >
                                      {a.url}
                                    </span>
                                  )}
                                  <BadgeTag tone="info">{a.kind}</BadgeTag>
                                  <span className="admin-muted-small">{a.label || "Untitled"}</span>
                                  <Button
                                    variant="ghost"
                                    onClick={() =>
                                      setArtworkSources((prev) => prev.filter((x) => x.id !== a.id))
                                    }
                                  >
                                    Remove
                                  </Button>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="admin-form-grid-2">
                            <label htmlFor="artwork-kind" className="td-field">
                              <span className="td-label">Artwork kind</span>
                              <select
                                id="artwork-kind"
                                className="td-input"
                                value={artKind}
                                onChange={(e) =>
                                  setArtKind(e.target.value as ArtworkSourceDto["kind"])
                                }
                              >
                                {ARTWORK_KINDS.map((k) => (
                                  <option key={k} value={k}>
                                    {k}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <Input
                              label="Label"
                              name="artworkLabel"
                              value={artLabel}
                              onChange={(e) => setArtLabel(e.target.value)}
                              placeholder="Main poster"
                            />
                            <Input
                              label="Artwork URL"
                              name="artworkUrl"
                              value={artUrl}
                              onChange={(e) => setArtUrl(e.target.value)}
                              placeholder="https://…/artwork.jpg"
                            />
                            <div className="td-field">
                              <span className="td-label">Or upload file</span>
                              <input
                                aria-label="Upload artwork file"
                                type="file"
                                accept="image/*"
                                className="td-input"
                                disabled={uploadingAsset}
                                onChange={(e) => setArtFile(e.target.files?.[0] ?? null)}
                              />
                              {artFile ? (
                                <span className="admin-muted-small">
                                  {artFile.name} · {(artFile.size / 1024 / 1024).toFixed(1)} MB
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <div>
                            <Button
                              variant="secondary"
                              disabled={busy || uploadingAsset}
                              onClick={() => void handleAddArtwork()}
                            >
                              + Add Artwork
                            </Button>
                          </div>

                          {assetsByKind(["poster", "backdrop", "tv_artwork"]).length > 0 ? (
                            <div className="td-field">
                              <span className="td-label">Uploaded storage assets</span>
                              <ul className="admin-clean-list">
                                {assetsByKind(["poster", "backdrop", "tv_artwork"]).map((a) => (
                                  <li key={a.id} className="admin-clean-list-row">
                                    <span>
                                      <strong>{a.kind}</strong> · {a.storageKey} · {a.processingStatus}
                                    </span>
                                    <BadgeTag tone={a.processingStatus === "ready" ? "success" : "info"}>
                                      {a.processingStatus}
                                    </BadgeTag>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="admin-stack-md" style={{ marginTop: 14 }}>
                    {uploadProgress !== null ? (
                      <div
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={uploadProgress}
                        aria-label="Asset upload progress"
                        style={{
                          height: 8,
                          borderRadius: 999,
                          background: "rgba(255,255,255,0.12)",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${uploadProgress}%`,
                            height: "100%",
                            background: "var(--accent, #e11d48)",
                            transition: "width 160ms ease",
                          }}
                        />
                      </div>
                    ) : null}
                    {loadingAssets ? (
                      <Skeleton height={44} />
                    ) : null}
                    {previewUrl ? (
                      <video
                        aria-label="Admin preview player"
                        src={previewUrl}
                        controls
                        style={{ width: "100%", maxHeight: "340px", background: "#000" }}
                      />
                    ) : null}
                    <div className="admin-edit-footer">
                      <Button variant="ghost" onClick={() => void refreshAssetsOnly()}>
                        Refresh Assets
                      </Button>
                      <Button
                        variant="primary"
                        loading={busy}
                        onClick={() => void saveTitle()}
                        hint="Persist asset & quality settings"
                      >
                        Save Assets &amp; Quality
                      </Button>
                    </div>
                  </div>
                </Card>
              </section>
            ) : null}

            {activeTab === "territories" ? (
              <section
                id="panel-territories"
                role="tabpanel"
                aria-labelledby="tab-territories"
                className="td-card"
              >
                <Card title={`Territory Rights: ${titleRecord.title}`}>
                  <div className="admin-stack-md">
                    <form onSubmit={(e) => void handleSaveTerritory(e)} className="admin-form-grid-2">
                      <Input
                        label="Territory country code"
                        name="countryCode"
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        placeholder="US"
                      />
                      <label htmlFor="territory-access-type" className="td-field">
                        <span className="td-label">Access type</span>
                        <select
                          id="territory-access-type"
                          className="td-input"
                          value={accessType}
                          onChange={(e) =>
                            setAccessType(e.target.value as "svod" | "tvod" | "avod" | "free")
                          }
                        >
                          <option value="svod">svod</option>
                          <option value="tvod">tvod</option>
                          <option value="avod">avod</option>
                          <option value="free">free</option>
                        </select>
                      </label>
                      <label className="admin-checkbox-label admin-col-span-2">
                        <input
                          type="checkbox"
                          checked={isTerritoryAllowed}
                          onChange={(e) => setIsTerritoryAllowed(e.target.checked)}
                        />
                        <span>Allowed in territory (uncheck to geo-block)</span>
                      </label>
                      <div className="admin-edit-footer admin-col-span-2">
                        <Button type="submit" loading={busy} hint="Upsert territory licensing rule">
                          Save Territory Right
                        </Button>
                      </div>
                    </form>

                    {savedTerritories.length > 0 ? (
                      <div className="admin-hero-badges">
                        {savedTerritories.map((entry) => (
                          <BadgeTag key={entry} tone="success">
                            {entry}
                          </BadgeTag>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </Card>
              </section>
            ) : null}

            {activeTab === "publishing" ? (
              <section
                id="panel-publishing"
                role="tabpanel"
                aria-labelledby="tab-publishing"
                className="td-card"
              >
                <Card title={`Editorial Workflow (WF-001): ${titleRecord.title}`}>
                  <div className="admin-stack-md">
                    <FooterMetaStrip
                      items={[
                        `Current state: ${titleRecord.editorialStatus ?? "draft"}`,
                        `Metadata: ${titleRecord.title && titleRecord.slug ? "ready" : "incomplete"}`,
                        `Ready assets: ${readyAssetCount} of ${titleAssets.length}`,
                      ]}
                    />

                    <Input
                      label="Schedule publishAt (ISO, optional)"
                      name="schedulePublishAt"
                      value={schedulePublishAt}
                      onChange={(e) => setSchedulePublishAt(e.target.value)}
                      placeholder="2026-12-20T00:00:00Z"
                    />

                    <div className="admin-toolbar-group">
                      <Button
                        variant="secondary"
                        disabled={busy}
                        hint="Move draft to editorial review"
                        onClick={() => void handleTransition("review")}
                      >
                        Submit Review
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busy}
                        hint="Mark reviewed title approved"
                        onClick={() => void handleTransition("approved")}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busy}
                        hint="Schedule future release timestamp"
                        onClick={() => void handleTransition("scheduled")}
                      >
                        Schedule
                      </Button>
                      <Button
                        disabled={busy}
                        hint="Publish title live to catalog"
                        onClick={() => void handleTransition("published")}
                      >
                        Publish
                      </Button>
                    </div>
                  </div>
                </Card>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </AdminShell>
  );
}
