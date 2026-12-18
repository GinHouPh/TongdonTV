"use client";

import Link from "next/link";
import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import { Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { ConsumerNav } from "@/components/consumer-nav";
import { createBrowserApiClient } from "@/lib/api";
import { useSessionStore } from "@/stores/session-store";

export default function LoginPage(): JSX.Element {
  const setSession = useSessionStore((s) => s.setSession);
  const currentUser = useSessionStore((s) => s.user);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage("Email and password are required.");
      return;
    }

    setSubmitting(true);
    try {
      const client = createBrowserApiClient();
      const result = await client.login({ email: email.trim(), password });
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
      setSubmitting(false);
    }
  }

  return (
    <main className="login-backdrop">
      <ConsumerNav />
      <h1>Sign in to TongdonTV</h1>
      <Card>
        <form onSubmit={(e) => void handleSubmit(e)} noValidate style={{ display: "grid", gap: "16px" }}>
          <Input
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
          {successMessage ? <Toast tone="success" message={successMessage} /> : null}
          <Button type="submit" loading={submitting}>
            Sign in
          </Button>
        </form>
        {currentUser ? <p>Active account: {currentUser.email}</p> : null}
        <p>
          New to TongdonTV? <Link href="/auth/register">Create an account</Link> ·{" "}
          <Link href="/auth/recover">Reset password</Link>
        </p>
      </Card>
    </main>
  );
}
