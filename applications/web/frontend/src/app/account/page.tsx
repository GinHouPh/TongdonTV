"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import {
  Button,
  Card,
  DataTable,
  Input,
  Skeleton,
  ThemeSwatchPicker,
  Toast,
} from "@tongdontv/react-design-system";
import type { DeviceDto } from "@tongdontv/react-shared-models";
import { createBrowserApiClient } from "@/lib/api";
import { detectPlaybackCapabilities } from "@/lib/playback-capabilities";
import { useSessionStore } from "@/stores/session-store";

export default function AccountPage(): JSX.Element {
  const accessToken = useSessionStore((s) => s.accessToken);
  const user = useSessionStore((s) => s.user);
  const queryClient = useQueryClient();

  const [displayName, setDisplayName] = useState("");
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const playbackCaps = detectPlaybackCapabilities();

  const devicesQuery = useQuery({
    queryKey: ["devices", accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => createBrowserApiClient().listDevices(),
  });

  const registerMutation = useMutation({
    mutationFn: (name: string) =>
      createBrowserApiClient().registerDevice({
        fingerprint: `web-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        platform: "web",
        displayName: name,
      }),
    onSuccess: async () => {
      setDisplayName("");
      setDeviceError(null);
      await queryClient.invalidateQueries({ queryKey: ["devices"] });
    },
    onError: (err) => {
      setDeviceError(
        err instanceof ApiClientError ? err.message : "Unable to register this device.",
      );
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => createBrowserApiClient().revokeDevice(id),
    onSuccess: async () => {
      setDeviceError(null);
      await queryClient.invalidateQueries({ queryKey: ["devices"] });
    },
  });

  if (!accessToken) {
    return (
      <main>
        <h1>Account &amp; Devices</h1>
        <Toast tone="warning" message="Sign in required to manage registered devices." />
        <Link href="/auth/login">Go to sign in</Link>
      </main>
    );
  }

  function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeviceError(null);
    if (!displayName.trim()) {
      setDeviceError("Device name is required.");
      return;
    }
    registerMutation.mutate(displayName.trim());
  }

  const devices: DeviceDto[] = devicesQuery.data?.data ?? [];

  return (
    <main>
      <h1>Account &amp; Devices</h1>
      {user ? <p>Signed in as {user.email}</p> : null}

      <Card title="Devices">
        {devicesQuery.isLoading ? <Skeleton height={64} label="Loading devices" /> : null}
        {devicesQuery.isError ? (
          <Toast tone="danger" message="Unable to load registered devices." />
        ) : null}
        {!devicesQuery.isLoading && !devicesQuery.isError ? (
          <DataTable
            caption="Registered devices"
            columns={[
              { key: "displayName", header: "Device", render: (d) => d.displayName ?? d.fingerprint },
              { key: "platform", header: "Platform" },
              {
                key: "actions",
                header: "Actions",
                render: (d) => (
                  <Button variant="danger" onClick={() => revokeMutation.mutate(d.id)}>
                    Revoke
                  </Button>
                ),
              },
            ]}
            rows={devices}
            getRowKey={(d) => d.id}
            emptyMessage="No devices registered yet."
          />
        ) : null}

        <form onSubmit={handleRegister} noValidate style={{ display: "grid", gap: "12px", marginTop: "16px" }}>
          <Input
            label="Device name"
            name="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
          {deviceError ? <Toast tone="danger" message={deviceError} /> : null}
          <Button type="submit" loading={registerMutation.isPending}>
            Register this device
          </Button>
        </form>
      </Card>

      <Card title="Media & Codec Matrix">
        <div data-testid="desktop-codec-matrix-banner" style={{ display: "grid", gap: "6px", fontSize: "13px" }}>
          <div>Preferred protocol: <strong>{playbackCaps.preferredProtocol.toUpperCase()}</strong></div>
          <div>MSE: {playbackCaps.mseSupported ? "Supported" : "Fallback"} · Native HLS: {playbackCaps.hlsNative ? "Supported" : "No"}</div>
          <div>EME DRM: {playbackCaps.emeSupported ? "Available" : "Standard"}</div>
        </div>
      </Card>

      <Card title="Studio Appearance">
        <p style={{ margin: "0 0 12px", color: "var(--ink-soft)" }}>
          Choose a Crimson-Obsidian Studio accent swatch for your browser session.
        </p>
        <ThemeSwatchPicker />
      </Card>
    </main>
  );
}
