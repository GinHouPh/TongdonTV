import type { JSX } from "react";
import { DesktopPageClient } from "@/components/desktop-page-client";

export default async function DynamicExperiencePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ region?: string }>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  const { region } = await searchParams;
  return <DesktopPageClient rawSlug={slug} {...(region ? { region } : {})} />;
}
