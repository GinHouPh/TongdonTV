import { NextResponse } from "next/server";
import { adminWebConfig } from "@/lib/config";
import { mapReadiness } from "@/lib/readiness";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const response = await fetch(`${adminWebConfig.apiBaseUrl}/health/ready`, {
      cache: "no-store",
      signal: AbortSignal.timeout(adminWebConfig.readinessTimeoutMs),
    });

    const body: unknown = await response.json().catch(() => null);
    return NextResponse.json(mapReadiness(response.status, body));
  } catch {
    return NextResponse.json(mapReadiness(null, null));
  }
}
