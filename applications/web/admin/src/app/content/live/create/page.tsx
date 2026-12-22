"use client";

import { Suspense, type JSX } from "react";
import { LiveTvCreateScreen } from "@/components/live-tv/live-tv-create-screen";

/**
 * CR-042: dedicated Live TV "Create Channel & Stream" route.
 */
export default function CreateLiveTvChannelPage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <LiveTvCreateScreen />
    </Suspense>
  );
}
