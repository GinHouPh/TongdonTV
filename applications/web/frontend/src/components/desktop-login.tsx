"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { TitleSummaryDto } from "@tongdontv/react-shared-models";
import { Button, Input, Toast } from "@tongdontv/react-design-system";
import { createBrowserApiClient } from "@/lib/api";
import { DesktopMockArtwork } from "@/lib/desktop-mock-artwork";
import { useSessionStore } from "@/stores/session-store";

const SLIDE_DURATION_MS = 7000;
const TICK_INTERVAL_MS = 250;

export function buildDesktopLoginMedia(catalog: TitleSummaryDto[]): TitleSummaryDto[] {
  const excluded = new Set(["season", "episode", "audio", "live_tv"]);
  return catalog
    .filter((t) => !excluded.has(t.type.toLowerCase()))
    .slice(0, 12);
}

export interface DesktopLoginViewProps {
  initialMode?: "signIn" | "register" | undefined;
  enableRemoteMedia?: boolean | undefined;
}

export function DesktopLoginView({
  initialMode = "signIn",
  enableRemoteMedia = true,
}: DesktopLoginViewProps): JSX.Element {
  const setSession = useSessionStore((s) => s.setSession);
  const currentUser = useSessionStore((s) => s.user);

  const [mode, setMode] = useState<"signIn" | "register">(initialMode);
  const [media, setMedia] = useState<TitleSummaryDto[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!enableRemoteMedia) return;
    let active = true;
    createBrowserApiClient()
      .listCatalogTitles({ page: 1, limit: 50 })
      .then((res) => {
        if (!active) return;
        setMedia(buildDesktopLoginMedia(res.data));
      })
      .catch(() => {
        // Fallback to empty/static background
      });
    return () => {
      active = false;
    };
  }, [enableRemoteMedia]);

  useEffect(() => {
    if (media.length <= 1) return;
    const id = window.setInterval(() => {
      setElapsedMs((prev) => {
        const next = prev + TICK_INTERVAL_MS;
        if (next >= SLIDE_DURATION_MS) {
          setSelectedIndex((idx) => (idx + 1) % media.length);
          return 0;
        }
        return next;
      });
    }, TICK_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [media.length]);

  const activeMedia = useMemo(
    () => (media.length > 0 ? media[selectedIndex % media.length]! : null),
    [media, selectedIndex],
  );
  const backdropUrl = activeMedia ? DesktopMockArtwork.bannerFor(activeMedia) : "/mock/banner_mix.webp";
  const progressPct = Math.min(100, (elapsedMs / SLIDE_DURATION_MS) * 100);

  async function handleSignIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage("Email and password are required.");
      return;
    }
    setBusy(true);
    try {
      const result = await createBrowserApiClient().login({
        email: email.trim(),
        password,
      });
      if (result.mfaRequired || !result.tokens || !result.user) {
        setErrorMessage("MFA verification is required for this account.");
        return;
      }
      setSession({
        user: result.user,
        accessToken: result.tokens.accessToken,
        refreshToken: result.tokens.refreshToken,
      });
      setSuccessMessage(`Signed in as ${result.user.email}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(
          err.status === 429
            ? "Too many sign-in attempts. Please wait and try again."
            : err.message,
        );
      } else {
        setErrorMessage("Unable to sign in right now.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    if (!displayName.trim() || !email.trim() || !password) {
      setErrorMessage("Display name, email, and password are required.");
      return;
    }
    setBusy(true);
    try {
      const client = createBrowserApiClient();
      const result = await client.register({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      });
      setSession({
        user: result.user,
        accessToken: result.tokens.accessToken,
        refreshToken: result.tokens.refreshToken,
      });
      setSuccessMessage(`Account created for ${result.user.email}`);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Registration failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="desktop-login-view"
      data-testid="desktop-login-view"
      style={{ backgroundImage: `url(${backdropUrl})` }}
    >
      <div className="desktop-login-scrim" data-testid="desktop-login-background" />

      {/* Top Trailer Carousel */}
      <div className="desktop-login-stage">
        {media.length > 0 ? (
          <div className="desktop-login-carousel" data-testid="desktop-login-carousel">
            {media.map((item, idx) => {
              const selected = idx === selectedIndex % media.length;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`desktop-login-card-${item.slug}`}
                  className={`desktop-login-card ${selected ? "is-selected" : ""}`}
                  onClick={() => {
                    setSelectedIndex(idx);
                    setElapsedMs(0);
                  }}
                >
                  <img src={DesktopMockArtwork.bannerFor(item)} alt={item.title} />
                  {selected ? (
                    <div
                      className="desktop-login-progress"
                      data-testid="desktop-login-trailer-progress"
                    >
                      <div style={{ width: `${progressPct}%` }} />
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {activeMedia ? (
          <div className="desktop-login-now-playing">
            <span>TRAILER PREVIEW</span>
            <h2 data-testid={`desktop-login-now-playing-title-${activeMedia.slug}`}>
              {activeMedia.title.toUpperCase()}
            </h2>
            <p data-testid="desktop-login-now-playing-meta">
              {activeMedia.type} • {activeMedia.maturityRating.toUpperCase()}
            </p>
          </div>
        ) : null}
      </div>

      {/* Right Auth Pane */}
      <aside className="desktop-login-pane" data-testid="desktop-login-pane">
        <div className="desktop-login-brand" data-testid="desktop-login-brand">
          TongdonTV
        </div>

        <div className="desktop-login-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signIn"}
            data-testid="desktop-login-tab-signin"
            className={`desktop-tag-chip ${mode === "signIn" ? "is-active" : ""}`}
            onClick={() => {
              setMode("signIn");
              setErrorMessage(null);
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            data-testid="desktop-login-tab-register"
            className={`desktop-tag-chip ${mode === "register" ? "is-active" : ""}`}
            onClick={() => {
              setMode("register");
              setErrorMessage(null);
            }}
          >
            Create account
          </button>
        </div>

        {mode === "signIn" ? (
          <form onSubmit={(e) => void handleSignIn(e)} className="desktop-login-form">
            <h1 data-testid="desktop-login-heading">Sign in</h1>
            <Input
              label="Email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
            {successMessage ? <Toast tone="success" message={successMessage} /> : null}
            <Button type="submit" loading={busy}>
              Sign in
            </Button>
            <div className="desktop-login-links">
              <Link href="/auth/recover">Forgot password?</Link>
              <Link href="/browse">Browse catalog</Link>
            </div>
            {currentUser ? <p className="desktop-title-card-sub">Signed in as {currentUser.email}</p> : null}
          </form>
        ) : (
          <form onSubmit={(e) => void handleRegister(e)} className="desktop-login-form">
            <h1 data-testid="desktop-login-register-heading">Create account</h1>
            <Input
              label="Display name"
              name="displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <Input
              label="Email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
            {successMessage ? <Toast tone="success" message={successMessage} /> : null}
            <Button type="submit" loading={busy}>
              Create account
            </Button>
          </form>
        )}
      </aside>
    </div>
  );
}
