import type { Metadata } from "next";
import type { JSX } from "react";
import { TitleDetailClient } from "@/components/title-detail-client";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const readableTitle = slug
    .split("-")
    .map((part) => (part ? part[0]!.toUpperCase() + part.slice(1) : ""))
    .join(" ");
  return {
    title: readableTitle || "Title Details",
    description: `Watch ${readableTitle || "this title"} on TongdonTV.`,
    alternates: {
      canonical: `/title/${slug}`,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title: `${readableTitle || "Title"} | TongdonTV`,
      type: "video.other",
      url: `/title/${slug}`,
    },
  };
}

export default async function TitleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  return <TitleDetailClient slug={slug} />;
}
