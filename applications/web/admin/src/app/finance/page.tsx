"use client";

import { useCallback, useEffect, useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  AdminUserBillingDto,
  AdminUserDetailDto,
  AdminUserSummaryDto,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, Skeleton, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { useBookmarkableFilters } from "@/lib/url-filters";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DEFAULT_FINANCE_FILTERS = {
  email: "",
};

export default function FinanceSupportPage(): JSX.Element {
  const accessToken = useAdminSessionStore((s) => s.accessToken);
  const roles = useAdminSessionStore((s) => s.roles);
  const canRefund = roles.includes("finance_operator") || roles.includes("super_admin");
  const { filters, setFilter, resetFilters } = useBookmarkableFilters(DEFAULT_FINANCE_FILTERS);

  const [customers, setCustomers] = useState<AdminUserSummaryDto[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<AdminUserDetailDto | null>(null);
  const [selectedBilling, setSelectedBilling] = useState<AdminUserBillingDto | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [paymentTransactionId, setPaymentTransactionId] = useState("");
  const [amountMinor, setAmountMinor] = useState("");
  const [reason, setReason] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadUsers = useCallback(async (email?: string) => {
    setLoadingUsers(true);
    setLoadError(null);
    try {
      const res = await createAdminApiClient().adminSearchUsers(
        email?.trim() ? { email: email.trim() } : undefined,
      );
      setCustomers(res.data);
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : "Failed to load customers.");
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  async function inspectCustomer(customer: AdminUserSummaryDto) {
    setLoadingDetail(true);
    setDetailError(null);
    setSelectedDetail(null);
    setSelectedBilling(null);
    try {
      const client = createAdminApiClient();
      const [detail, billing] = await Promise.all([
        client.adminGetUserDetail(customer.id),
        client.adminGetUserBilling(customer.id),
      ]);
      setSelectedDetail(detail);
      setSelectedBilling(billing);
    } catch (err) {
      setDetailError(
        err instanceof ApiClientError ? err.message : "Failed to inspect customer context.",
      );
    } finally {
      setLoadingDetail(false);
    }
  }

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    setLoadingUsers(true);
    setLoadError(null);
    const initialEmail = filters.email.trim();
    createAdminApiClient()
      .adminSearchUsers(initialEmail ? { email: initialEmail } : undefined)
      .then((res) => {
        if (active) setCustomers(res.data);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof ApiClientError ? err.message : "Failed to search customers.",
          );
        }
      })
      .finally(() => {
        if (active) setLoadingUsers(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
          <div className="admin-filter-row">
            <Input
              label="Filter by customer email"
              name="emailFilter"
              value={filters.email}
              onChange={(e) => setFilter("email", e.target.value)}
            />
            <Button variant="secondary" onClick={() => void loadUsers(filters.email)}>
              Search Customers
            </Button>
            {filters.email ? (
              <Button
                variant="ghost"
                onClick={() => {
                  resetFilters();
                  void loadUsers("");
                }}
              >
                Clear filter
              </Button>
            ) : null}
          </div>

          {loadingUsers ? (
            <div style={{ display: "grid", gap: "8px", marginTop: "12px" }} aria-busy="true">
              <Skeleton height={32} />
              <Skeleton height={32} />
            </div>
          ) : loadError ? (
            <div style={{ display: "grid", gap: "10px", marginTop: "12px" }}>
              <Toast tone="danger" message={loadError} />
              <div>
                <Button variant="secondary" onClick={() => void loadUsers(filters.email)}>
                  Retry Customer Search
                </Button>
              </div>
            </div>
          ) : customers.length === 0 ? (
            <p>No customer accounts matched.</p>
          ) : (
            <ul style={{ display: "grid", gap: "8px", paddingLeft: "1.25rem" }}>
              {customers.map((c) => (
                <li
                  key={c.id}
                  style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}
                >
                  <span>
                    <strong>{c.email}</strong> — {c.status} ({c.id})
                  </span>
                  <Button
                    variant="ghost"
                    aria-label={`Inspect customer ${c.id}`}
                    onClick={() => void inspectCustomer(c)}
                  >
                    Inspect account
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {loadingDetail ? <Skeleton height={48} /> : null}
          {detailError ? <Toast tone="danger" message={detailError} /> : null}

          {selectedDetail && selectedBilling ? (
            <div
              style={{
                marginTop: "12px",
                padding: "12px",
                borderRadius: "8px",
                border: "1px solid var(--border)",
                display: "grid",
                gap: "10px",
              }}
            >
              <strong>Support Context: {selectedDetail.user.email}</strong>
              <p style={{ margin: 0, color: "var(--text-muted)" }}>
                Account ID: {selectedDetail.user.id} · Status: {selectedDetail.user.status}
              </p>
              <div>
                <strong>Profiles ({selectedDetail.profiles.length}):</strong>{" "}
                {selectedDetail.profiles.length === 0
                  ? "none"
                  : selectedDetail.profiles
                      .map((p) => `${p.displayName} (${p.maturityRating})`)
                      .join(", ")}
              </div>
              <div>
                <strong>Devices ({selectedDetail.devices.length}):</strong>{" "}
                {selectedDetail.devices.length === 0
                  ? "none"
                  : selectedDetail.devices
                      .map((d) => `${d.displayName ?? d.fingerprint} [${d.platform}]`)
                      .join(", ")}
              </div>
              <div>
                <strong>
                  Subscriptions ({selectedBilling.subscriptions.length}) · Entitlements (
                  {selectedBilling.entitlements.length})
                </strong>
              </div>
              <div>
                <strong>Payment Transactions ({selectedBilling.transactions.length})</strong>
                {selectedBilling.transactions.length === 0 ? (
                  <p style={{ margin: "4px 0 0" }}>No payment transactions recorded.</p>
                ) : (
                  <ul style={{ margin: "6px 0 0", paddingLeft: "1.25rem", display: "grid", gap: "6px" }}>
                    {selectedBilling.transactions.map((tx) => (
                      <li
                        key={tx.id}
                        style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}
                      >
                        <span>
                          {tx.id} · {tx.amountMinor} {tx.currency} · {tx.status} ({tx.provider})
                        </span>
                        {canRefund ? (
                          <Button
                            variant="secondary"
                            aria-label={`Prefill refund ${tx.id}`}
                            onClick={() => {
                              setPaymentTransactionId(tx.id);
                              setAmountMinor(String(tx.amountMinor));
                            }}
                          >
                            Prefill Refund
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </Card>

        {canRefund ? (
          <Card title="Issue Audited Refund (DR-004)">
            <form onSubmit={(e) => void handleRefund(e)} style={{ display: "grid", gap: "12px" }}>
              <Toast
                tone="info"
                message="Audited financial action: creates an immutable ledger & audit_events record."
              />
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
