"use client";

import { useEffect, useState, type JSX } from "react";
import type { ExperienceBootstrapDto } from "@tongdontv/react-shared-models";
import { createBrowserApiClient } from "@/lib/api";
import {
  desktopLiveChannelsFromSchedule,
  type DesktopLiveChannel,
} from "@/lib/desktop-live-tv";
import { DesktopLiveTvPage } from "@/components/desktop-live-tv";
import { DesktopShell } from "@/components/desktop-shell";
import { useSessionStore } from "@/stores/session-store";

export default function LiveTvRoutePage(): JSX.Element {
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const [bootstrap, setBootstrap] = useState<ExperienceBootstrapDto | null>(null);
  const [channels, setChannels] = useState<DesktopLiveChannel[] | undefined>(undefined);

  useEffect(() => {
    let active = true;
    const client = createBrowserApiClient();
    Promise.all([
      client
        .getExperienceBootstrap({
          pageSlug: "live-tv",
          platform: "web",
          ...(activeProfileId ? { profileId: activeProfileId } : {}),
        })
        .catch(() => null),
      client
        .getLiveTvSchedule()
        .then((res) => desktopLiveChannelsFromSchedule(res.data))
        .catch(() => undefined),
    ]).then(([bootRes, liveRes]) => {
      if (!active) return;
      if (bootRes) setBootstrap(bootRes);
      if (liveRes && liveRes.length > 0) setChannels(liveRes);
    });
    return () => {
      active = false;
    };
  }, [activeProfileId]);

  return (
    <DesktopShell bootstrap={bootstrap} activePageSlug="live-tv" fullBleedLead>
      <DesktopLiveTvPage channels={channels} />
    </DesktopShell>
  );
}
