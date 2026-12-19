"use client";

import Link from "next/link";
import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import { Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { createBrowserApiClient } from "@/lib/api";

export default function RecoverPage(): JSX.Element {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!email.trim()) {
      setErrorMessage("Email is required.");
      return;
    }
    setSubmitting(true);
    try {
      const client = createBrowserApiClient();
      const res = await client.requestPasswordReset(email.trim());
      setStatusMessage(res.message);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Unable to request reset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-backdrop">
      <h1>Reset your password</h1>
      <Card>
        <form onSubmit={(e) => void handleSubmit(e)} noValidate style={{ display: "grid", gap: "16px" }}>
          <Input
            label="Email"
            type="email"
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
          {statusMessage ? <Toast tone="info" message={statusMessage} /> : null}
          <Button type="submit" loading={submitting}>
            Send reset link
          </Button>
        </form>
        <p>
          <Link href="/auth/login">Back to sign in</Link>
        </p>
      </Card>
    </main>
  );
}
