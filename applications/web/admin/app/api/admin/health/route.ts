import { NextResponse } from "next/server";

const API_BASE_URL = process.env.ADMIN_API_BASE_URL ?? "http://127.0.0.1:4000";

export async function GET() {
  try {
    const response = await fetch(`${API_BASE_URL}/health/ready`, {
      cache: "no-store",
      headers: { accept: "application/json" },
    });

    const body = await response.json();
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
