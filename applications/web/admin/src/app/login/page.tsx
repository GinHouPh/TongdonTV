"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type JSX,
  type KeyboardEvent,
} from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import {
  Button,
  Card,
  Input,
  ThemeSwatchPicker,
  Toast,
} from "@tongdontv/react-design-system";
import { AdminBrandMark, PaletteSwatchIcon } from "@/components/admin-icons";
import { MfaOtpInput } from "@/components/mfa-otp-input";
import { createAdminApiClient } from "@/lib/api";
import { ADMIN_MFA_REQUIRED } from "@/lib/auth-policy";
import { useLocationSearch } from "@/lib/use-location-search";
import { decodeRolesFromJwt, useAdminSessionStore } from "@/stores/admin-session-store";

function resolveSafeNextPath(search: string): string {
  const raw = new URLSearchParams(search).get("next");
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/login")) {
    return "/dashboard";
  }
  return raw;
}

export default function AdminLoginPage(): JSX.Element {
  const router = useRouter();
  const search = useLocationSearch();
  const nextPath = useMemo(() => resolveSafeNextPath(search), [search]);

  const mfaChallengeToken = useAdminSessionStore((s) => s.mfaChallengeToken);
  const user = useAdminSessionStore((s) => s.user);
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const mfaVerified = useAdminSessionStore((s) => s.mfaVerified);
  const hydrating = useAdminSessionStore((s) => s.hydrating);
  const setChallenge = useAdminSessionStore((s) => s.setChallenge);
  const clearSession = useAdminSessionStore((s) => s.clearSession);
  const setSession = useAdminSessionStore((s) => s.setSession);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const alreadyAuthenticated =
    !hydrating && Boolean(accessToken) && (!ADMIN_MFA_REQUIRED || mfaVerified);

  useEffect(() => {
    if (!alreadyAuthenticated) return;
    router.replace(nextPath);
  }, [alreadyAuthenticated, nextPath, router]);

  useEffect(() => {
    if (!themePickerOpen) return;
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") setThemePickerOpen(false);
    }
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (target && !target.closest(".admin-popover-anchor")) {
        setThemePickerOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [themePickerOpen]);

  function handlePasswordKeyState(event: KeyboardEvent<HTMLInputElement>) {
    if (typeof event.getModifierState === "function") {
      setCapsLockOn(event.getModifierState("CapsLock"));
    }
  }

  async function handleCredentialsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage("Operator email and password are required.");
      return;
    }

    setSubmitting(true);
    try {
      const client = createAdminApiClient();
      const res = await client.login({ email: email.trim(), password });
      if (res.mfaRequired) {
        if (!res.mfaChallengeToken) {
          setErrorMessage("MFA challenge token missing from server response.");
          return;
        }
        setChallenge({
          user: res.user ?? null,
          challengeToken: res.mfaChallengeToken,
        });
        return;
      }

      if (!res.tokens?.accessToken || !res.tokens?.refreshToken) {
        setErrorMessage("Login response did not include session tokens.");
        return;
      }

      const roles = decodeRolesFromJwt(res.tokens.accessToken);
      const resolvedUser = res.user ?? {
        id: "operator",
        email: email.trim(),
        status: "active",
      };
      setSession({
        user: resolvedUser,
        accessToken: res.tokens.accessToken,
        refreshToken: res.tokens.refreshToken,
        roles,
        mfaVerified: false,
      });
      setStatusMessage(`Signed in as ${resolvedUser.email}`);
      router.push(nextPath);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Invalid operator credentials.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMfaSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!mfaChallengeToken || !code.trim()) {
      setErrorMessage("Authenticator code is required.");
      return;
    }

    setSubmitting(true);
    try {
      const client = createAdminApiClient();
      const res = await client.verifyMfa({
        challengeToken: mfaChallengeToken,
        code: code.trim(),
      });
      const roles = decodeRolesFromJwt(res.tokens.accessToken);
      setSession({
        user: res.user,
        accessToken: res.tokens.accessToken,
        refreshToken: res.tokens.refreshToken,
        roles,
        mfaVerified: true,
      });
      setStatusMessage(`MFA verified for ${res.user.email}`);
      router.push(nextPath);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Invalid MFA code.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetChallenge() {
    clearSession();
    setCode("");
    setErrorMessage(null);
    setStatusMessage(null);
  }

  return (
    <main className="admin-login-page login-backdrop">
      <header className="admin-login-topbar">
        <div className="admin-login-brand">
          <AdminBrandMark />
          <div className="admin-login-brand-copy">
            <span className="admin-login-brand-name">TongdonTV</span>
            <span className="admin-login-env-badge">Operator Console</span>
          </div>
        </div>

        <div className="admin-popover-anchor">
          <button
            type="button"
            className="admin-login-theme-btn"
            aria-expanded={themePickerOpen}
            aria-label="Appearance and theme"
            onClick={() => setThemePickerOpen((prev) => !prev)}
          >
            <PaletteSwatchIcon />
            <span>Appearance</span>
          </button>
          {themePickerOpen ? (
            <div role="region" aria-label="Appearance theme selector" className="admin-popover admin-popover--wide">
              <div className="admin-popover-head">
                <strong>Studio Theme</strong>
                <button
                  type="button"
                  className="admin-close-btn"
                  aria-label="Close theme selector"
                  onClick={() => setThemePickerOpen(false)}
                >
                  ×
                </button>
              </div>
              <ThemeSwatchPicker />
            </div>
          ) : null}
        </div>
      </header>

      <div className="admin-login-shell">
        <section aria-label="Platform security overview" className="admin-login-hero">
          <p className="admin-page-eyebrow">Enterprise OTT Control Plane</p>
          <h1 className="admin-login-headline">
            Unified Broadcast, Catalog &amp; Operations
          </h1>
          <p className="admin-login-lead">
            Manage multi-platform catalog publishing, live channels, subscriber entitlements,
            and SDUI app experiences from a single audited workspace.
          </p>

          <ul className="admin-login-posture">
            <li className="admin-login-posture-item">
              <span className="admin-login-posture-dot admin-login-posture-dot--accent" aria-hidden="true" />
              <div>
                <strong>Role-Based Access Control</strong>
                <p>Least-privilege isolation across Content, Finance, Support, and Super Admin roles.</p>
              </div>
            </li>
            <li className="admin-login-posture-item">
              <span className="admin-login-posture-dot admin-login-posture-dot--ok" aria-hidden="true" />
              <div>
                <strong>Immutable Audit Trail</strong>
                <p>Every sign-in, catalog publish, and policy change is recorded with actor correlation IDs.</p>
              </div>
            </li>
            <li className="admin-login-posture-item">
              <span className="admin-login-posture-dot admin-login-posture-dot--info" aria-hidden="true" />
              <div>
                <strong>
                  {ADMIN_MFA_REQUIRED ? "6-Digit TOTP MFA Enforced" : "Encrypted JWT Session Policy"}
                </strong>
                <p>
                  {ADMIN_MFA_REQUIRED
                    ? "Hardware or authenticator app verification is required after credential check."
                    : "Short-lived operator access tokens with automatic refresh rotation."}
                </p>
              </div>
            </li>
          </ul>
        </section>

        <section aria-label="Operator authentication" className="admin-login-card-panel">
          <Card className="admin-login-card">
            <div className="admin-login-card-head">
              <span className="admin-login-step-pill">
                {!mfaChallengeToken
                  ? ADMIN_MFA_REQUIRED
                    ? "Step 1 of 2 · Credentials"
                    : "Operator Sign in"
                  : "Step 2 of 2 · Authenticator"}
              </span>
              <h2 className="admin-login-card-title">
                {!mfaChallengeToken ? "Sign in to Console" : "Verify 6-Digit MFA"}
              </h2>
              <p className="admin-login-card-subtitle">
                {!mfaChallengeToken
                  ? "Use your assigned operator credentials to continue."
                  : `Enter the 6-digit TOTP code for ${user?.email ?? "your account"}.`}
              </p>
            </div>

            {!mfaChallengeToken ? (
              <form
                onSubmit={(e) => void handleCredentialsSubmit(e)}
                noValidate
                className="admin-login-form"
              >
                <Input
                  label="Operator email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="operator@tongdontv.local"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

                <div className="admin-password-wrap">
                  <Input
                    label="Password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    placeholder="Enter operator password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyUp={handlePasswordKeyState}
                    onKeyDown={handlePasswordKeyState}
                    onBlur={() => setCapsLockOn(false)}
                  />
                  <button
                    type="button"
                    className="admin-password-toggle"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>

                {capsLockOn ? (
                  <p className="admin-caps-hint" role="status">
                    Caps Lock is active
                  </p>
                ) : null}

                {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

                <Button
                  type="submit"
                  loading={submitting}
                  className="admin-login-submit"
                  hint={
                    ADMIN_MFA_REQUIRED
                      ? "Verify credentials and proceed to MFA"
                      : "Sign in and open Admin Dashboard"
                  }
                >
                  {ADMIN_MFA_REQUIRED ? "Continue to MFA" : "Sign in"}
                </Button>
              </form>
            ) : (
              <form
                onSubmit={(e) => void handleMfaSubmit(e)}
                noValidate
                className="admin-login-form"
              >
                <MfaOtpInput value={code} onChange={setCode} disabled={submitting} />
                {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
                <Button
                  type="submit"
                  loading={submitting}
                  className="admin-login-submit"
                  hint="Verify 6-digit MFA code and open Admin Dashboard"
                >
                  Verify MFA &amp; Sign in
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={submitting}
                  onClick={handleResetChallenge}
                >
                  Use different credentials
                </Button>
              </form>
            )}

            {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}

            {accessToken && (!ADMIN_MFA_REQUIRED || mfaVerified) ? (
              <div className="admin-login-active-session">
                <span>Signed in as {user?.email ?? "operator"}</span>
                <Link href={nextPath} className="admin-login-continue-link">
                  Open Dashboard →
                </Link>
              </div>
            ) : null}

            <footer className="admin-login-card-footer">
              <span>Authorized TongdonTV personnel only. Sessions are monitored and audited.</span>
            </footer>
          </Card>
        </section>
      </div>
    </main>
  );
}
