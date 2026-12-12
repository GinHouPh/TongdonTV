import { describe, expect, it, vi } from "vitest";
import { ApiClientError, TongdonApiClient } from "./index.js";

describe("TongdonApiClient (OpenAPI typed client)", () => {
  it("registers, logs in, lists profiles, and handles 409 ERR_AUTH_DEVICE_LIMIT", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
            tokens: { accessToken: "at-1", refreshToken: "rt-1", expiresIn: 900 },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "p-1",
                displayName: "Main",
                maturityRating: "adult",
                isKids: false,
                preferredLocale: "en",
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "ERR_AUTH_DEVICE_LIMIT",
              message: "Device limit reached.",
              correlationId: "00000000-0000-4000-8000-000000000010",
            },
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ),
      );

    const client = new TongdonApiClient({
      baseUrl: "http://127.0.0.1:4000",
      fetchImpl: fetchMock,
    });

    const reg = await client.register({
      email: "viewer@tongdontv.local",
      password: "VeryStrongPassword!123",
      displayName: "Main",
    });
    expect(reg.tokens.accessToken).toBe("at-1");
    client.setAccessToken(reg.tokens.accessToken);

    const profiles = await client.listProfiles();
    expect(profiles.data[0]?.displayName).toBe("Main");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://127.0.0.1:4000/api/v1/profiles",
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: "Bearer at-1" }),
      }),
    );

    await expect(
      client.registerDevice({ fingerprint: "fp-6", platform: "web", displayName: "Extra" }),
    ).rejects.toMatchObject({
      status: 409,
      code: "ERR_AUTH_DEVICE_LIMIT",
    } satisfies Partial<ApiClientError>);
  });
});
