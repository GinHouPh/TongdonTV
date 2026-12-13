"use client";

import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import { Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import {
  INITIAL_PROVIDER_CARDS,
  MASKED_SECRET,
  maskProviderConfig,
  type ProviderCardSeed,
} from "@/lib/mask-secrets";

export default function ProvidersSettingsPage(): JSX.Element {
  const [providers, setProviders] = useState<ProviderCardSeed[]>(INITIAL_PROVIDER_CARDS);
  const [selectedId, setSelectedId] = useState(INITIAL_PROVIDER_CARDS[0]?.id ?? "prov-streaming-1");
  const [adapterKey, setAdapterKey] = useState(INITIAL_PROVIDER_CARDS[0]?.adapterKey ?? "mediamtx");
  const [endpointUrl, setEndpointUrl] = useState("http://localhost:8888");
  const [newSecret, setNewSecret] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  function handleSelectProvider(provider: ProviderCardSeed) {
    setSelectedId(provider.id);
    setAdapterKey(provider.adapterKey);
    const urlVal = provider.config.baseUrl ?? provider.config.endpoint ?? "";
    setEndpointUrl(typeof urlVal === "string" ? urlVal : "");
    setNewSecret("");
    setIsActive(provider.isActive);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!adapterKey.trim()) {
      setErrorMessage("Adapter key is required.");
      return;
    }

    const payloadConfig: Record<string, unknown> = {
      ...(endpointUrl.trim() ? { baseUrl: endpointUrl.trim() } : {}),
      ...(newSecret.trim() ? { signingSecret: newSecret.trim() } : {}),
    };

    setBusy(true);
    try {
      const updated = await createAdminApiClient().adminUpdateProvider(selectedId, {
        adapterKey: adapterKey.trim(),
        config: payloadConfig,
        isActive,
      });
      const masked = maskProviderConfig(updated.config);
      setProviders((prev) =>
        prev.map((item) =>
          item.id === selectedId
            ? {
                ...item,
                adapterKey: updated.adapterKey,
                isActive: updated.isActive,
                config: masked,
              }
            : item,
        ),
      );
      setNewSecret("");
      setStatusMessage(
        `Provider configuration saved for ${updated.adapterKey} (secrets masked per DR-005).`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to update provider configuration.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell title="Providers & Secrets" requiredRoles={["super_admin"]}>
      <div style={{ display: "grid", gap: "16px" }}>
        <Toast
          tone="info"
          message={`DR-005: Stored credentials are always masked (${MASKED_SECRET}) and never echoed back in plaintext.`}
        />

        <div className="admin-grid-2">
          {providers.map((provider) => {
            const masked = maskProviderConfig(provider.config);
            return (
              <Card key={provider.id} title={provider.label}>
                <div style={{ display: "grid", gap: "8px" }}>
                  <p style={{ margin: 0 }}>
                    Adapter: <strong>{provider.adapterKey}</strong> · Health:{" "}
                    <strong>{provider.health}</strong> · Active:{" "}
                    <strong>{provider.isActive ? "yes" : "no"}</strong>
                  </p>
                  <dl style={{ margin: 0 }}>
                    {Object.entries(masked).map(([key, value]) => (
                      <div key={key}>
                        <dt>{key}</dt>
                        <dd>{String(value)}</dd>
                      </div>
                    ))}
                  </dl>
                  <div>
                    <Button
                      variant="secondary"
                      onClick={() => handleSelectProvider(provider)}
                    >
                      Configure {provider.adapterKey}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        <Card title={`Update Adapter (${selectedId})`}>
          <form onSubmit={(e) => void handleSave(e)} noValidate style={{ display: "grid", gap: "12px" }}>
            <Input
              label="Adapter key"
              name="adapterKey"
              value={adapterKey}
              onChange={(e) => setAdapterKey(e.target.value)}
            />
            <Input
              label="Base URL / Endpoint"
              name="endpointUrl"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
            />
            <Input
              label="New signing secret (optional rotation)"
              name="newSecret"
              type="password"
              value={newSecret}
              onChange={(e) => setNewSecret(e.target.value)}
            />
            <label style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Adapter enabled</span>
            </label>
            {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
            {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
            <Button type="submit" loading={busy}>
              Save Provider Config
            </Button>
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}
