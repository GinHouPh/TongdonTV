import { TongdonApiClient } from "@tongdontv/react-api-client";
import { useSessionStore } from "@/stores/session-store";

let refreshInFlight: Promise<string | null> | null = null;

async function refreshSessionAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  const { refreshToken, user } = useSessionStore.getState();
  if (!refreshToken) return null;

  refreshInFlight = (async () => {
    try {
      const rawClient = new TongdonApiClient({
        baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "",
      });
      const res = await rawClient.refresh(refreshToken);
      useSessionStore.getState().setSession({
        user: res.user ?? user ?? { id: "", email: "", status: "active" },
        accessToken: res.tokens.accessToken,
        refreshToken: res.tokens.refreshToken,
      });
      return res.tokens.accessToken;
    } catch {
      useSessionStore.getState().clearSession();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export function createBrowserApiClient(): TongdonApiClient {
  return new TongdonApiClient({
    baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "",
    getAccessToken: () => useSessionStore.getState().accessToken,
    refreshAccessToken: refreshSessionAccessToken,
  });
}
