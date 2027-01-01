"use client";

import { useEffect, useState, type JSX } from "react";
import type { ExperienceBootstrapDto, TitleSummaryDto } from "@tongdontv/react-shared-models";
import { createBrowserApiClient } from "@/lib/api";
import { DesktopShell } from "@/components/desktop-shell";
import { DesktopPlaylistsPage } from "@/components/desktop-playlists";
import { useDesktopPlaylists } from "@/components/desktop-playlist-provider";
import { useSessionStore } from "@/stores/session-store";

export default function PlaylistsRoutePage(): JSX.Element {
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const playlistCtx = useDesktopPlaylists();
  const [bootstrap, setBootstrap] = useState<ExperienceBootstrapDto | null>(null);
  const [catalog, setCatalog] = useState<TitleSummaryDto[]>([]);

  useEffect(() => {
    let active = true;
    const client = createBrowserApiClient();
    Promise.all([
      client
        .getExperienceBootstrap({
          pageSlug: "home",
          platform: "web",
          ...(activeProfileId ? { profileId: activeProfileId } : {}),
        })
        .catch(() => null),
      client.listCatalogTitles({ page: 1, limit: 50 }).catch(() => ({ data: [] as TitleSummaryDto[] })),
    ]).then(([bootRes, catRes]) => {
      if (!active) return;
      if (bootRes) setBootstrap(bootRes);
      setCatalog(catRes.data);
      playlistCtx?.seedFromCatalog(catRes.data);
    });
    return () => {
      active = false;
    };
  }, [activeProfileId, playlistCtx]);

  return (
    <DesktopShell bootstrap={bootstrap} activePageSlug="playlists">
      <DesktopPlaylistsPage catalog={catalog} />
    </DesktopShell>
  );
}
