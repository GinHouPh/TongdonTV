"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import { Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { AdminBrandMark } from "@/components/admin-icons";
import { MfaOtpInput } from "@/components/mfa-otp-input";
import { createAdminApiClient } from "@/lib/api";
import { ADMIN_MFA_REQUIRED } from "@/lib/auth-policy";
import { decodeRolesFromJwt, useAdminSessionStore } from "@/stores/admin-session-store";

export default function AdminLoginPage(): JSX.Element {
  const router = useRouter();
  const mfaChallengeToken = useAdminSessionStore((s) => s.mfaChallengeToken);
  const user = useAdminSessionStore((s) => s.user);
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const setChallenge = useAdminSessionStore((s) => s.setChallenge);
  const setSession = useAdminSessionStore((s) => s.setSession);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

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
      router.push("/dashboard");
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
      router.push("/dashboard");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Invalid MFA code.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="admin-auth-main login-backdrop">
      <div className="admin-auth-card-wrap">
        <div className="admin-auth-brand">
          <AdminBrandMark />
          <div>
            <p className="admin-page-eyebrow">TongdonTV Operator Access</p>
            <h1>Admin Console Sign in</h1>
          </div>
        </div>
        <Card>
        {!mfaChallengeToken ? (
          <form onSubmit={(e) => void handleCredentialsSubmit(e)} noValidate style={{ display: "grid", gap: "12px" }}>
            <Input
              label="Operator email"
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Password"
              type="password"
              name="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
            <Button
              type="submit"
              loading={submitting}
              hint={ADMIN_MFA_REQUIRED ? "Verify credentials and proceed to MFA" : "Sign in and open Admin Dashboard"}
            >
              {ADMIN_MFA_REQUIRED ? "Continue to MFA" : "Sign in"}
            </Button>
          </form>
        ) : (
          <form onSubmit={(e) => void handleMfaSubmit(e)} noValidate style={{ display: "grid", gap: "12px" }}>
            <p>Enter the 6-digit TOTP authenticator code for {user?.email ?? "your account"}.</p>
            <MfaOtpInput value={code} onChange={setCode} disabled={submitting} />
            {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
            <Button
              type="submit"
              loading={submitting}
              hint="Verify 6-digit MFA code and open Admin Dashboard"
            >
              Verify MFA &amp; Sign in
            </Button>
          </form>
        )}

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {accessToken ? (
          <p>
            <Link href="/dashboard">Open Dashboard</Link> ·{" "}
            <Link href="/content">Content Studio</Link> ·{" "}
            <Link href="/jobs">Media Queue</Link> ·{" "}
            <Link href="/experience">Experience Rails</Link> ·{" "}
            <Link href="/finance">Finance &amp; Support</Link> ·{" "}
            <Link href="/settings/admins">Admin Users</Link> ·{" "}
            <Link href="/settings/security">Security Policies</Link> ·{" "}
            <Link href="/settings/rbac">RBAC Settings</Link> ·{" "}
            <Link href="/settings/providers">Providers &amp; Secrets</Link> ·{" "}
            <Link href="/audit">Audit Logs</Link>
          </p>
        ) : null}
        </Card>
      </div>
    </main>
  );
}
