"use client";

import Link from "next/link";
import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import { Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { createBrowserApiClient } from "@/lib/api";
import { useSessionStore } from "@/stores/session-store";

export default function RegisterPage(): JSX.Element {
  const setSession = useSessionStore((s) => s.setSession);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!displayName.trim() || !email.trim() || password.length < 12) {
      setErrorMessage("Display name, valid email, and a password of at least 12 characters are required.");
      return;
    }

    setSubmitting(true);
    try {
      const client = createBrowserApiClient();
      const res = await client.register({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      });
      setSession({
        user: res.user,
        accessToken: res.tokens.accessToken,
        refreshToken: res.tokens.refreshToken,
      });
      setSuccessMessage(`Account created for ${res.user.email}`);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Registration failed. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-backdrop">
      <h1>Create your TongdonTV account</h1>
      <Card>
        <form onSubmit={(e) => void handleSubmit(e)} noValidate style={{ display: "grid", gap: "16px" }}>
          <Input
            label="Display name"
            name="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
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
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
          {successMessage ? <Toast tone="success" message={successMessage} /> : null}
          <Button type="submit" loading={submitting}>
            Create account
          </Button>
        </form>
        <p>
          Already registered? <Link href="/auth/login">Sign in</Link>
        </p>
      </Card>
    </main>
  );
}
