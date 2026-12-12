import type { JSX } from "react";
import { WatchPlayerClient } from "@/components/watch-player-client";

export default async function WatchPage({
  params,
}: {
  params: Promise<{ titleId: string }>;
}): Promise<JSX.Element> {
  const { titleId } = await params;
  return <WatchPlayerClient titleId={titleId} />;
}
