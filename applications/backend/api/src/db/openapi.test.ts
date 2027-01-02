import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

const contractPath = path.resolve(
  process.cwd(),
  "../../../packages/shared/api_contracts/openapi.json",
);

const requiredOperations: Record<string, string[]> = {
  "/health/live": ["get"],
  "/health/ready": ["get"],
  "/api/v1/auth/register": ["post"],
  "/api/v1/auth/login": ["post"],
  "/api/v1/auth/mfa/verify": ["post"],
  "/api/v1/auth/refresh": ["post"],
  "/api/v1/auth/logout": ["post"],
  "/api/v1/auth/password-reset": ["post"],
  "/api/v1/profiles": ["get", "post"],
  "/api/v1/profiles/{id}": ["patch", "delete"],
  "/api/v1/devices": ["get", "post"],
  "/api/v1/devices/{id}": ["delete"],
  "/api/v1/me/continue-watching": ["get"],
  "/api/v1/experience/home": ["get"],
  "/api/v1/experience/pages/{slug}": ["get"],
  "/api/v1/experience/bootstrap": ["get"],
  "/api/v1/catalog/titles": ["get"],
  "/api/v1/catalog/titles/{slug}": ["get"],
  "/api/v1/catalog/search": ["get"],
  "/api/v1/playback/authorize": ["post"],
  "/api/v1/playback/heartbeat": ["post"],
  "/api/v1/playback/stop": ["post"],
  "/api/v1/plans": ["get"],
  "/api/v1/checkout/session": ["post"],
  "/api/v1/me/subscriptions": ["get"],
  "/api/v1/me/entitlements": ["get"],
  "/api/v1/webhooks/payments/{provider}": ["post"],
  "/api/v1/admin/titles": ["get", "post"],
  "/api/v1/admin/titles/import/search": ["post"],
  "/api/v1/admin/titles/import": ["post"],
  "/api/v1/admin/titles/import/csv": ["post"],
  "/api/v1/admin/titles/bulk-delete": ["post"],
  "/api/v1/admin/titles/{id}": ["get", "patch", "delete"],
  "/api/v1/admin/titles/{id}/assets": ["get"],
  "/api/v1/admin/collections": ["get", "post"],
  "/api/v1/admin/collections/{id}": ["patch", "delete"],
  "/api/v1/admin/assets/upload-url": ["post"],
  "/api/v1/admin/titles/{id}/preview-playback": ["post"],
  "/api/v1/admin/titles/{id}/transition": ["post"],
  "/api/v1/admin/experience": ["get", "put"],
  "/api/v1/admin/experience/pages": ["get", "post"],
  "/api/v1/admin/experience/pages/{slug}": ["delete"],
  "/api/v1/admin/experience/history": ["get"],
  "/api/v1/admin/experience/rollback": ["post"],
  "/api/v1/admin/experience/navigation": ["get", "put"],
  "/api/v1/admin/experience/export": ["get"],
  "/api/v1/admin/experience/import": ["post"],
  "/api/v1/admin/experience/appearance": ["get", "put"],
  "/api/v1/admin/users": ["get"],
  "/api/v1/admin/admins": ["get", "post"],
  "/api/v1/admin/admins/{id}": ["patch"],
  "/api/v1/admin/admins/{id}/reset-mfa": ["post"],
  "/api/v1/admin/security/policy": ["get", "put"],
  "/api/v1/admin/analytics/business": ["get"],
  "/api/v1/admin/analytics/streaming": ["get"],
  "/api/v1/admin/refunds": ["post"],
  "/api/v1/admin/rbac/roles": ["get", "post", "patch"],
  "/api/v1/admin/audit-logs": ["get"],
  "/api/v1/admin/providers/{id}": ["put"],
};

describe("OpenAPI contract", () => {
  it("is a valid OpenAPI 3 document covering every contracted operation", async () => {
    const document = JSON.parse(await readFile(contractPath, "utf8")) as {
      openapi?: string;
      info?: { title?: string; version?: string };
      paths?: Record<string, Record<string, { operationId?: string; responses?: object }>>;
    };

    expect(document.openapi).toMatch(/^3\./);
    expect(document.info?.title).toBe("TongdonTV API");
    expect(document.info?.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(document.paths).toBeDefined();

    const operationIds = new Set<string>();
    for (const [route, methods] of Object.entries(requiredOperations)) {
      const pathItem = document.paths?.[route];
      expect(pathItem, `missing path ${route}`).toBeDefined();
      for (const method of methods) {
        const operation = pathItem?.[method];
        expect(operation, `missing ${method.toUpperCase()} ${route}`).toBeDefined();
        expect(operation?.responses, `${method.toUpperCase()} ${route} has no responses`).toBeDefined();
        expect(operation?.operationId, `${method.toUpperCase()} ${route} has no operationId`).toBeTruthy();
        expect(operationIds.has(operation!.operationId!)).toBe(false);
        operationIds.add(operation!.operationId!);
      }
    }
  });
});
