import { NextResponse } from "next/server";
import { discoverFontFiles } from "@/lib/font-studio/font-discovery";

export const dynamic = "force-dynamic";

/** Lists font files discovered in the repository and Flutter desktop asset folders. */
export async function GET(): Promise<NextResponse> {
  try {
    const files = discoverFontFiles();
    const fonts = files.map((file) => ({
      id: `${file.source}:${file.fileName}`,
      family: file.family,
      displayName: file.family,
      fileName: file.fileName,
      source: file.source,
      format: file.format,
      sizeBytes: file.sizeBytes,
      url: `/api/fonts/file?source=${encodeURIComponent(file.source)}&file=${encodeURIComponent(file.fileName)}`,
    }));
    return NextResponse.json({ fonts });
  } catch {
    return NextResponse.json({ fonts: [] });
  }
}
