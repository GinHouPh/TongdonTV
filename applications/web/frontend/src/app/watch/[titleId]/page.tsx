import type { Metadata } from "next";
import type { JSX } from "react";
import { WatchPlayerClient } from "@/components/watch-player-client";
import { buildPrivateNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPrivateNoIndexMetadata("Watch Playback");

export default async function WatchPage({
  params,
}: {
  params: Promise<{ titleId: string }>;
}): Promise<JSX.Element> {
  const { titleId } = await params;
  return <WatchPlayerClient titleId={titleId} />;
}
