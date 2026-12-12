import { NextRequest, NextResponse } from "next/server";
import { adminWebConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;
  const baseUrl = process.env.ADMIN_API_BASE_URL ?? adminWebConfig.apiBaseUrl;
  const targetUrl = new URL(`/api/v1/${path.join("/")}`, baseUrl);
  targetUrl.search = request.nextUrl.search;

  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  const auth = request.headers.get("authorization");
  if (auth) headers.set("authorization", auth);
  const reqId = request.headers.get("x-request-id");
  if (reqId) headers.set("x-request-id", reqId);
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);

  const method = request.method;
  const hasBody = method !== "GET" && method !== "HEAD";
  const body = hasBody ? await request.text() : undefined;

  try {
    const upstream = await fetch(targetUrl.toString(), {
      method,
      headers,
      ...(body !== undefined ? { body } : {}),
      cache: "no-store",
    });

    const responseHeaders = new Headers();
    const upstreamType = upstream.headers.get("content-type");
    if (upstreamType) responseHeaders.set("content-type", upstreamType);

    if (upstream.status === 204) {
      return new NextResponse(null, { status: 204, headers: responseHeaders });
    }

    const payload = await upstream.text();
    return new NextResponse(payload, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "ERR_PROVIDER_UNAVAILABLE",
          message: "Backend service unavailable",
          correlationId: crypto.randomUUID(),
        },
      },
      { status: 503 },
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PATCH = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
