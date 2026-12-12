import { TongdonApiClient } from "@tongdontv/react-api-client";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export function createAdminApiClient(): TongdonApiClient {
  return new TongdonApiClient({
    baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "",
    getAccessToken: () => useAdminSessionStore.getState().accessToken,
  });
}
