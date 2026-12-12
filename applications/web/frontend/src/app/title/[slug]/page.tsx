import type { JSX } from "react";
import { TitleDetailClient } from "@/components/title-detail-client";

export default async function TitleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  return <TitleDetailClient slug={slug} />;
}
