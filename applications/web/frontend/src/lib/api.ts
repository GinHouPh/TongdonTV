import { TongdonApiClient } from "@tongdontv/react-api-client";
import { useSessionStore } from "@/stores/session-store";

export function createBrowserApiClient(): TongdonApiClient {
  return new TongdonApiClient({
    baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "",
    getAccessToken: () => useSessionStore.getState().accessToken,
  });
}
