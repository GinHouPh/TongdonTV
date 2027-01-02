"use client";

import { useRef, useState, type ChangeEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  ExperienceLayoutBundleDto,
  ExperiencePlatform,
} from "@tongdontv/react-shared-models";
import { Button, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";

export function isValidExperienceLayoutBundle(value: unknown): value is ExperienceLayoutBundleDto {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  return (
    obj.format === "tongdontv.experience.layout" &&
    obj.version === 1 &&
    Array.isArray(obj.pages) &&
    Array.isArray(obj.navigation)
  );
}

export function buildBundleFilename(params?: {
  platform?: ExperiencePlatform;
  pageSlug?: string;
}): string {
  const datePart = new Date().toISOString().slice(0, 10);
  const parts = ["tongdontv-experience-layouts"];
  if (params?.platform && params.platform !== "all") parts.push(params.platform);
  if (params?.pageSlug) parts.push(params.pageSlug);
  parts.push(datePart);
  return `${parts.join("-")}.json`;
}

export function downloadExperienceLayoutBundle(
  bundle: ExperienceLayoutBundleDto,
  filename: string,
): void {
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export interface ExperienceLayoutTransferControlsProps {
  platform?: ExperiencePlatform;
  pageSlug?: string;
  exportLabel?: string;
  importLabel?: string;
  onImported?: () => Promise<void> | void;
  onStatus?: (message: string) => void;
  onError?: (message: string) => void;
}

export function ExperienceLayoutTransferControls({
  platform,
  pageSlug,
  exportLabel = "Export Layouts",
  importLabel = "Import Layouts",
  onImported,
  onStatus,
  onError,
}: ExperienceLayoutTransferControlsProps): JSX.Element {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pendingBundle, setPendingBundle] = useState<ExperienceLayoutBundleDto | null>(null);
  const [pendingFilename, setPendingFilename] = useState<string>("");
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [publishMode, setPublishMode] = useState<"preserve" | "publish" | "draft">("preserve");
  const [localStatus, setLocalStatus] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const reportStatus = (msg: string) => {
    setLocalError(null);
    setLocalStatus(msg);
    onStatus?.(msg);
  };

  const reportError = (msg: string) => {
    setLocalStatus(null);
    setLocalError(msg);
    onError?.(msg);
  };

  const handleExport = async () => {
    setExporting(true);
    setLocalError(null);
    try {
      const bundle = await createAdminApiClient().adminExportExperienceLayouts({
        ...(platform && platform !== "all" ? { platform } : {}),
        ...(pageSlug ? { pageSlug } : {}),
      });
      const filename = buildBundleFilename({
        ...(platform ? { platform } : {}),
        ...(pageSlug ? { pageSlug } : {}),
      });
      downloadExperienceLayoutBundle(bundle, filename);
      reportStatus(
        `Exported ${bundle.pages.length} page layout(s) and ${bundle.navigation.length} header/menu config(s) to ${filename}.`,
      );
    } catch (err) {
      reportError(
        err instanceof ApiClientError ? err.message : "Failed to export experience layouts.",
      );
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setLocalError(null);
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isValidExperienceLayoutBundle(parsed)) {
        reportError(
          "Invalid file format. Please select a TongdonTV Experience Layout JSON bundle (format: tongdontv.experience.layout, v1).",
        );
        return;
      }
      setPendingBundle(parsed);
      setPendingFilename(file.name);
      setImportMode("merge");
      setPublishMode("preserve");
    } catch {
      reportError("Could not parse JSON file. Please choose a valid exported layout file.");
    }
  };

  const confirmImport = async () => {
    if (!pendingBundle) return;
    setImporting(true);
    setLocalError(null);
    try {
      const res = await createAdminApiClient().adminImportExperienceLayouts({
        bundle: pendingBundle,
        mode: importMode,
        ...(publishMode === "preserve" ? {} : { publish: publishMode === "publish" }),
      });
      setPendingBundle(null);
      setPendingFilename("");
      reportStatus(
        `Imported ${res.importedPages} page layout(s) and ${res.importedNavigation} header/menu config(s) (${res.mode} mode).`,
      );
      await onImported?.();
    } catch (err) {
      reportError(
        err instanceof ApiClientError ? err.message : "Failed to import experience layouts.",
      );
    } finally {
      setImporting(false);
    }
  };

  const platformsInBundle = pendingBundle
    ? Array.from(
        new Set([
          ...pendingBundle.pages.map((p) => p.platform),
          ...pendingBundle.navigation.map((n) => n.platform),
        ]),
      )
    : [];

  return (
    <>
      <div style={{ display: "inline-flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
        <Button
          type="button"
          variant="secondary"
          loading={exporting}
          onClick={() => void handleExport()}
        >
          {exportLabel}
        </Button>
        <Button
          type="button"
          variant="secondary"
          loading={importing}
          onClick={() => fileInputRef.current?.click()}
        >
          {importLabel}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          aria-label={importLabel}
          data-testid="experience-layout-import-input"
          style={{ display: "none" }}
          onChange={(e) => void handleFileChange(e)}
        />
      </div>

      {!onStatus && localStatus ? <Toast tone="success" message={localStatus} /> : null}
      {!onError && localError ? <Toast tone="danger" message={localError} /> : null}

      {pendingBundle ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Import App Experience Layouts"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(4, 5, 6, 0.78)",
            backdropFilter: "blur(6px)",
            display: "grid",
            placeItems: "center",
            padding: "20px",
            zIndex: 70,
          }}
        >
          <div
            style={{
              width: "min(520px, 100%)",
              backgroundColor: "var(--surface-panel, #111214)",
              border: "1px solid var(--border-subtle, #2a2b2f)",
              borderRadius: "16px",
              padding: "22px",
              display: "grid",
              gap: "14px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Import Experience Layouts</h2>
              <button
                type="button"
                aria-label="Close import dialog"
                onClick={() => setPendingBundle(null)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "var(--text-muted)",
                  fontSize: "1.2rem",
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>

            <div
              style={{
                padding: "12px",
                borderRadius: "10px",
                backgroundColor: "var(--surface-recessed, #0b0c0e)",
                border: "1px solid var(--border-subtle, #2a2b2f)",
                display: "grid",
                gap: "4px",
                fontSize: "0.88rem",
              }}
            >
              <div>
                <strong>File:</strong> {pendingFilename}
              </div>
              <div>
                <strong>Page &amp; widget layouts:</strong> {pendingBundle.pages.length}
              </div>
              <div>
                <strong>Header &amp; menu configs:</strong> {pendingBundle.navigation.length}
              </div>
              <div>
                <strong>Platforms:</strong>{" "}
                {platformsInBundle.length > 0 ? platformsInBundle.join(", ") : "none"}
              </div>
            </div>

            <label style={{ display: "grid", gap: "6px", fontSize: "0.9rem" }}>
              <span>Import mode</span>
              <select
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as "merge" | "replace")}
              >
                <option value="merge">Merge (keep existing pages &amp; menus not in file)</option>
                <option value="replace">Replace (clear existing layouts in scope first)</option>
              </select>
            </label>

            <label style={{ display: "grid", gap: "6px", fontSize: "0.9rem" }}>
              <span>Status on import</span>
              <select
                value={publishMode}
                onChange={(e) =>
                  setPublishMode(e.target.value as "preserve" | "publish" | "draft")
                }
              >
                <option value="preserve">Keep exported status (draft / published)</option>
                <option value="publish">Publish all imported layouts immediately</option>
                <option value="draft">Import all as drafts</option>
              </select>
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
              <Button type="button" variant="secondary" onClick={() => setPendingBundle(null)}>
                Cancel
              </Button>
              <Button type="button" loading={importing} onClick={() => void confirmImport()}>
                Confirm Import
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
