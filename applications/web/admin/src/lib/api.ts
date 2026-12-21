import { TongdonApiClient } from "@tongdontv/react-api-client";
import {
  decodeRolesFromJwt,
  useAdminSessionStore,
} from "@/stores/admin-session-store";

const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

// Single-flight refresh: concurrent 401s share one refresh call, since the API
// rotates the refresh token on every use (a second parallel call would fail).
let inflightRefresh: Promise<string | null> | null = null;

function refreshSessionAccessToken(): Promise<string | null> {
  if (inflightRefresh) return inflightRefresh;
  inflightRefresh = (async (): Promise<string | null> => {
    const state = useAdminSessionStore.getState();
    if (!state.refreshToken) return null;
    try {
      // Bare client: no refresh callback, so a failed refresh cannot recurse.
      const bare = new TongdonApiClient({ baseUrl });
      const res = await bare.refresh(state.refreshToken);
      const roles = decodeRolesFromJwt(res.tokens.accessToken);
      useAdminSessionStore.getState().setSession({
        user: res.user ?? state.user ?? { id: "operator", email: "", status: "active" },
        accessToken: res.tokens.accessToken,
        refreshToken: res.tokens.refreshToken,
        roles: roles.length > 0 ? roles : state.roles,
        mfaVerified: state.mfaVerified,
      });
      return res.tokens.accessToken;
    } catch {
      return null;
    }
  })().finally(() => {
    inflightRefresh = null;
  });
  return inflightRefresh;
}

export function createAdminApiClient(): TongdonApiClient {
  return new TongdonApiClient({
    baseUrl,
    getAccessToken: () => useAdminSessionStore.getState().accessToken,
    refreshAccessToken: refreshSessionAccessToken,
  });
}
