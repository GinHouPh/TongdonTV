import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const openapiPath = path.resolve(import.meta.dirname, "openapi.json");

const expectedAdminOps = {
  "/api/v1/admin/titles/summary": ["get"],
  "/api/v1/admin/titles/{id}/territories": ["post"],
  "/api/v1/admin/jobs": ["get"],
  "/api/v1/admin/jobs/{id}/retry": ["post"],
  "/api/v1/admin/users/{id}": ["get"],
  "/api/v1/admin/users/{id}/billing": ["get"],
  "/api/v1/admin/commerce/summary": ["get"],
  "/api/v1/admin/providers": ["get"],
};

test("openapi.json covers all CR-006 Admin operational endpoints and valid schema refs", () => {
  const doc = JSON.parse(readFileSync(openapiPath, "utf8"));
  assert.match(doc.openapi, /^3\./);
  const schemas = doc.components?.schemas ?? {};
  const requestBodies = doc.components?.requestBodies ?? {};

  for (const [route, methods] of Object.entries(expectedAdminOps)) {
    const item = doc.paths?.[route];
    assert.ok(item, `Missing OpenAPI path ${route}`);
    for (const method of methods) {
      const op = item[method];
      assert.ok(op, `Missing ${method.toUpperCase()} ${route}`);
      assert.ok(op.operationId, `Missing operationId for ${method.toUpperCase()} ${route}`);
      assert.ok(op.responses?.["200"], `Missing 200 response for ${method.toUpperCase()} ${route}`);
    }
  }

  assert.ok(requestBodies.TerritoryRightUpsert, "Missing TerritoryRightUpsert requestBody");
  assert.ok(schemas.TitleSummaryCounts, "Missing TitleSummaryCounts schema");
  assert.ok(schemas.MediaJobPage, "Missing MediaJobPage schema");
  assert.ok(schemas.MediaJobEnvelope, "Missing MediaJobEnvelope schema");
  assert.ok(schemas.AdminUserDetail, "Missing AdminUserDetail schema");
  assert.ok(schemas.AdminUserBilling, "Missing AdminUserBilling schema");
  assert.ok(schemas.CommerceSummary, "Missing CommerceSummary schema");
  assert.ok(schemas.ProviderConfigList, "Missing ProviderConfigList schema");
});
