"use client";

import { useEffect, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { AdminUserSummaryDto } from "@tongdontv/react-shared-models";
import { Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useAdminSessionStore } from "@/stores/admin-session-store";

export default function FinanceSupportPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const roles = useAdminSessionStore((s) => s.roles);
  const canRefund = roles.includes("finance_operator") || roles.includes("super_admin");

  const [emailFilter, setEmailFilter] = useState("");
  const [customers, setCustomers] = useState<AdminUserSummaryDto[]>([]);
  const [paymentTransactionId, setPaymentTransactionId] = useState("");
  const [amountMinor, setAmountMinor] = useState("");
  const [reason, setReason] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadUsers(email?: string) {
    try {
      const res = await createAdminApiClient().adminSearchUsers(
        email?.trim() ? { email: email.trim() } : undefined,
      );
      setCustomers(res.data);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Failed to load customers.");
    }
  }

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    createAdminApiClient()
      .adminSearchUsers()
      .then((res) => {
        if (active) setCustomers(res.data);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof ApiClientError ? err.message : "Failed to search customers.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  async function handleRefund(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    const amount = Number(amountMinor);
    if (!paymentTransactionId.trim() || !Number.isFinite(amount) || amount < 1 || !reason.trim()) {
      setErrorMessage("Transaction ID, positive minor amount, and reason are required.");
      return;
    }

    setBusy(true);
    try {
      const res = await createAdminApiClient().adminCreateRefund({
        paymentTransactionId: paymentTransactionId.trim(),
        amountMinor: Math.trunc(amount),
        reason: reason.trim(),
      });
      setStatusMessage(`Refund ${res.data.id} issued (${res.data.status}).`);
      setPaymentTransactionId("");
      setAmountMinor("");
      setReason("");
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Refund failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell
      title="Finance & Support"
      requiredRoles={["support_operator", "finance_operator", "super_admin"]}
    >
      <div style={{ display: "grid", gap: "20px" }}>
        <Card title="Customer Lookup (Redacted Summary)">
          <div style={{ display: "flex", gap: "12px", alignItems: "end", flexWrap: "wrap" }}>
            <Input
              label="Filter by customer email"
              name="emailFilter"
              value={emailFilter}
              onChange={(e) => setEmailFilter(e.target.value)}
            />
            <Button variant="secondary" onClick={() => void loadUsers(emailFilter)}>
              Search Customers
            </Button>
          </div>
          {customers.length === 0 ? (
            <p>No customer accounts matched.</p>
          ) : (
            <ul>
              {customers.map((c) => (
                <li key={c.id}>
                  <strong>{c.email}</strong> — {c.status} ({c.id})
                </li>
              ))}
            </ul>
          )}
        </Card>

        {canRefund ? (
          <Card title="Issue Audited Refund (DR-004)">
            <form onSubmit={(e) => void handleRefund(e)} style={{ display: "grid", gap: "12px" }}>
              <Input
                label="Transaction ID"
                name="paymentTransactionId"
                value={paymentTransactionId}
                onChange={(e) => setPaymentTransactionId(e.target.value)}
              />
              <Input
                label="Refund amount (minor units)"
                name="amountMinor"
                type="number"
                value={amountMinor}
                onChange={(e) => setAmountMinor(e.target.value)}
              />
              <Input
                label="Refund reason"
                name="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <Button type="submit" loading={busy}>
                Issue Audited Refund
              </Button>
            </form>
          </Card>
        ) : (
          <Toast
            tone="warning"
            message="Refund issuance requires finance_operator or super_admin role."
          />
        )}

        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
      </div>
    </AdminShell>
  );
}
