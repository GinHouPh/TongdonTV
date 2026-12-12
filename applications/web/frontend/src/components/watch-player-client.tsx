"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { PlaybackAuthorizationDto } from "@tongdontv/react-shared-models";
import { Button, Card, Skeleton, Toast } from "@tongdontv/react-design-system";
import { ConsumerNav } from "@/components/consumer-nav";
import { createBrowserApiClient } from "@/lib/api";
import { useSessionStore } from "@/stores/session-store";

export interface WatchPlayerClientProps {
  titleId: string;
}

export function WatchPlayerClient({ titleId }: WatchPlayerClientProps): JSX.Element {
  const accessToken = useSessionStore((s) => s.accessToken);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const setActiveProfileId = useSessionStore((s) => s.setActiveProfileId);

  const [grant, setGrant] = useState<PlaybackAuthorizationDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [stopped, setStopped] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setErrorMessage("Sign in before starting playback.");
      setLoading(false);
      return;
    }

    let active = true;
    const client = createBrowserApiClient();

    (async () => {
      let profileId = activeProfileId;
      if (!profileId) {
        const profilesRes = await client.listProfiles();
        profileId = profilesRes.data[0]?.id ?? null;
        if (profileId) {
          setActiveProfileId(profileId);
        }
      }
      if (!profileId) {
        throw new ApiClientError({
          status: 403,
          code: "ERR_PROFILE_REQUIRED",
          message: "Select or create a viewer profile before starting playback.",
        });
      }

      const devicesRes = await client.listDevices();
      const device = devicesRes.data[0];
      if (!device) {
        throw new ApiClientError({
          status: 403,
          code: "ERR_DEVICE_REQUIRED",
          message: "Register this web browser under Account & Devices before playing.",
        });
      }
      return client.authorizePlayback({
        titleId,
        profileId,
        deviceId: device.id,
        preferredProtocol: "hls",
      });
    })()
      .then((authGrant) => {
        if (active) setGrant(authGrant);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof ApiClientError ? err.message : "Playback authorization denied.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken, activeProfileId, setActiveProfileId, titleId]);

  useEffect(() => {
    if (!grant || stopped) return;
    const intervalMs = Math.max(grant.heartbeatIntervalSec, 5) * 1000;
    const handle = setInterval(() => {
      const currentPos = Math.floor(videoRef.current?.currentTime ?? 0);
      const duration = Math.floor(videoRef.current?.duration || 0);
      void createBrowserApiClient()
        .heartbeatPlayback({
          sessionId: grant.sessionId,
          positionSeconds: currentPos,
          durationSeconds: Number.isFinite(duration) ? duration : 0,
        })
        .catch(() => {
          // Heartbeat retry happens on next interval
        });
    }, intervalMs);

    return () => {
      clearInterval(handle);
    };
  }, [grant, stopped]);

  async function handleStop() {
    if (!grant) return;
    const currentPos = Math.floor(videoRef.current?.currentTime ?? 0);
    await createBrowserApiClient().stopPlayback({
      sessionId: grant.sessionId,
      positionSeconds: currentPos,
    });
    setStopped(true);
  }

  return (
    <main style={{ display: "grid", gap: "20px" }}>
      <ConsumerNav />
      <h1>Watch Playback</h1>

      {loading ? <Skeleton height={240} label="Authorizing playback session" /> : null}

      {errorMessage ? (
        <div style={{ display: "grid", gap: "12px" }}>
          <Toast tone="danger" message={errorMessage} />
          <div style={{ display: "flex", gap: "16px" }}>
            <Link href="/plans">Subscribe or View Plans</Link>
            <Link href="/profiles">Select Profile</Link>
            <Link href="/account">Register Device</Link>
          </div>
        </div>
      ) : null}

      {grant && !stopped ? (
        <Card title={`Streaming (${grant.protocol.toUpperCase()})`}>
          <video
            ref={videoRef}
            aria-label="TongdonTV Video Player"
            controls
            src={grant.streamUrl}
            style={{ width: "100%", maxHeight: "480px", background: "#000" }}
          >
            {grant.captions.map((track) => (
              <track
                key={track.language}
                kind="captions"
                srcLang={track.language}
                label={track.label}
                src={track.url}
              />
            ))}
          </video>
          <div style={{ marginTop: "12px", display: "flex", gap: "12px", alignItems: "center" }}>
            <Button variant="secondary" onClick={() => void handleStop()}>
              Stop Playback
            </Button>
          </div>
        </Card>
      ) : null}

      {stopped ? <Toast tone="info" message="Playback stopped and concurrency lease released." /> : null}
    </main>
  );
}
