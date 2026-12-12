"use client";

import Link from "next/link";
import { useEffect, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  CheckoutResponseDto,
  EntitlementDto,
  PlanDto,
} from "@tongdontv/react-shared-models";
import { Button, Card, Toast } from "@tongdontv/react-design-system";
import { ConsumerNav } from "@/components/consumer-nav";
import { createBrowserApiClient } from "@/lib/api";
import { useSessionStore } from "@/stores/session-store";

export default function PlansPage(): JSX.Element {
  const accessToken = useSessionStore((s) => s.accessToken);
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [checkout, setCheckout] = useState<CheckoutResponseDto | null>(null);
  const [entitlements, setEntitlements] = useState<EntitlementDto[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    createBrowserApiClient()
      .listPlans("USD")
      .then((res) => {
        if (active) setPlans(res.data);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to load plans.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function refreshEntitlements() {
    if (!accessToken) return;
    try {
      const res = await createBrowserApiClient().listMyEntitlements();
      setEntitlements(res.data);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Unable to check entitlements.",
      );
    }
  }

  async function handleSubscribe(plan: PlanDto) {
    setErrorMessage(null);
    if (!accessToken) {
      setErrorMessage("Sign in before starting checkout.");
      return;
    }
    setBusyPlanId(plan.id);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3100";
      const session = await createBrowserApiClient().createCheckoutSession({
        planId: plan.id,
        purchaseType: "subscription",
        successUrl: `${origin}/plans?status=pending`,
        cancelUrl: `${origin}/plans?status=canceled`,
      });
      setCheckout(session);
      await refreshEntitlements();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Checkout creation failed.");
    } finally {
      setBusyPlanId(null);
    }
  }

  const hasActiveEntitlement = entitlements.some((e) => e.status === "active");

  return (
    <main style={{ display: "grid", gap: "20px" }}>
      <ConsumerNav />
      <h1>Subscription Plans</h1>

      {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

      {checkout && !hasActiveEntitlement ? (
        <Toast
          tone="warning"
          message={`Checkout ${checkout.checkoutSessionId} created via ${checkout.provider}. Pending payment webhook confirmation before entitlements activate.`}
        />
      ) : null}

      {checkout ? (
        <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
          <a href={checkout.redirectUrl} target="_blank" rel="noreferrer">
            Open Sandbox Payment Portal
          </a>
          <Button variant="secondary" onClick={() => void refreshEntitlements()}>
            Refresh Entitlement Status
          </Button>
        </div>
      ) : null}

      {hasActiveEntitlement ? (
        <Toast tone="success" message="Subscription active! Entitlement confirmed by backend." />
      ) : null}

      <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
        {plans.map((plan) => (
          <Card key={plan.id} title={plan.name}>
            <p>
              ${(plan.priceMinor / 100).toFixed(2)} {plan.currency} / {plan.billingInterval}
            </p>
            <p>
              Up to {plan.maxConcurrentStreams} concurrent streams · {plan.maxDevices} devices
            </p>
            <Button
              loading={busyPlanId === plan.id}
              onClick={() => void handleSubscribe(plan)}
            >
              Subscribe {plan.name}
            </Button>
          </Card>
        ))}
      </div>

      {!accessToken ? (
        <p>
          <Link href="/auth/login">Sign in</Link> to manage subscriptions and checkout.
        </p>
      ) : null}
    </main>
  );
}
