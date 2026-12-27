import fs from "node:fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { resolveFontFile } from "@/lib/font-studio/font-discovery";

export const dynamic = "force-dynamic";

/** Serves an allowlisted font file discovered from the repository asset folders. */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const source = request.nextUrl.searchParams.get("source") ?? "";
  const fileName = request.nextUrl.searchParams.get("file") ?? "";
  const resolved = resolveFontFile(source, fileName);
  if (!resolved) {
    return NextResponse.json(
      {
        error: {
          code: "ERR_FONT_NOT_FOUND",
          message: "Font file not found",
          correlationId: crypto.randomUUID(),
        },
      },
      { status: 404 },
    );
  }
  try {
    const data = await fs.readFile(resolved.filePath);
    const body = new Uint8Array(data);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "content-type": resolved.contentType,
        "content-length": String(body.byteLength),
        "cache-control": "public, max-age=3600",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "ERR_FONT_UNREADABLE",
          message: "Font file could not be read",
          correlationId: crypto.randomUUID(),
        },
      },
      { status: 500 },
    );
  }
}
