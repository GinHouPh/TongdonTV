import { NextResponse } from "next/server";
import { adminWebConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const baseUrl = process.env.ADMIN_API_BASE_URL ?? adminWebConfig.apiBaseUrl;
  try {
    const response = await fetch(`${baseUrl}/health/ready`, {
      cache: "no-store",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(adminWebConfig.readinessTimeoutMs),
    });
    const body = (await response.json()) as unknown;
    return NextResponse.json(body, { status: response.status });
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        checks: { postgres: "down", redis: "down" },
      },
      { status: 503 },
    );
  }
}
