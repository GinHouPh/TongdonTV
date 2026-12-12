import { NextResponse } from "next/server";
import { consumerWebConfig } from "@/lib/config";
import { mapServiceState } from "@/lib/readiness";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const response = await fetch(`${consumerWebConfig.apiBaseUrl}/health/ready`, {
      cache: "no-store",
      signal: AbortSignal.timeout(consumerWebConfig.readinessTimeoutMs),
    });

    const body: unknown = await response.json().catch(() => null);
    return NextResponse.json(mapServiceState(response.status, body));
  } catch {
    return NextResponse.json(mapServiceState(null, null));
  }
}
