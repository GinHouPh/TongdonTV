import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const openapiPath = path.resolve(import.meta.dirname, "openapi.json");

const expectedAdminOps = {
  "/api/v1/admin/titles/summary": ["get"],
  "/api/v1/admin/titles/{id}/territories": ["post"],
  "/api/v1/admin/titles/{id}/assets": ["get"],
  "/api/v1/admin/collections": ["get", "post"],
  "/api/v1/admin/collections/{id}": ["patch", "delete"],
  "/api/v1/admin/jobs": ["get"],
  "/api/v1/admin/jobs/{id}/retry": ["post"],
  "/api/v1/admin/users/{id}": ["get"],
  "/api/v1/admin/users/{id}/billing": ["get"],
  "/api/v1/admin/commerce/summary": ["get"],
  "/api/v1/admin/analytics/business": ["get"],
  "/api/v1/admin/analytics/streaming": ["get"],
  "/api/v1/admin/admins": ["get", "post"],
  "/api/v1/admin/admins/{id}": ["patch"],
  "/api/v1/admin/admins/{id}/reset-mfa": ["post"],
  "/api/v1/admin/security/policy": ["get", "put"],
  "/api/v1/admin/providers": ["get"],
  "/api/v1/experience/pages/{slug}": ["get"],
  "/api/v1/experience/bootstrap": ["get"],
  "/api/v1/admin/experience": ["get", "put"],
  "/api/v1/admin/experience/pages": ["get", "post"],
  "/api/v1/admin/experience/pages/{slug}": ["delete"],
  "/api/v1/admin/experience/history": ["get"],
  "/api/v1/admin/experience/rollback": ["post"],
  "/api/v1/admin/experience/navigation": ["get", "put"],
  "/api/v1/admin/experience/appearance": ["get", "put"],
};

test("openapi.json covers all CR-006 & CR-007 Admin operational endpoints and valid schema refs", () => {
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
      const hasSuccess =
        Boolean(op.responses?.["200"]) ||
        Boolean(op.responses?.["201"]) ||
        Boolean(op.responses?.["204"]);
      assert.ok(hasSuccess, `Missing 2xx response for ${method.toUpperCase()} ${route}`);
    }
  }

  assert.ok(requestBodies.TerritoryRightUpsert, "Missing TerritoryRightUpsert requestBody");
  assert.ok(requestBodies.AdminCreate, "Missing AdminCreate requestBody");
  assert.ok(requestBodies.AdminUpdate, "Missing AdminUpdate requestBody");
  assert.ok(requestBodies.SecurityPolicyUpdate, "Missing SecurityPolicyUpdate requestBody");
  assert.ok(requestBodies.CollectionWrite, "Missing CollectionWrite requestBody");
  assert.ok(schemas.TitleSummaryCounts, "Missing TitleSummaryCounts schema");
  assert.ok(schemas.MediaJobPage, "Missing MediaJobPage schema");
  assert.ok(schemas.MediaJobEnvelope, "Missing MediaJobEnvelope schema");
  assert.ok(schemas.MediaAssetList, "Missing MediaAssetList schema");
  assert.ok(schemas.AdminUserDetail, "Missing AdminUserDetail schema");
  assert.ok(schemas.AdminUserBilling, "Missing AdminUserBilling schema");
  assert.ok(schemas.CommerceSummary, "Missing CommerceSummary schema");
  assert.ok(schemas.ProviderConfigList, "Missing ProviderConfigList schema");
  assert.ok(schemas.AdminOperatorList, "Missing AdminOperatorList schema");
  assert.ok(schemas.SecurityPolicyStatus, "Missing SecurityPolicyStatus schema");
  assert.ok(schemas.BusinessAnalytics, "Missing BusinessAnalytics schema");
  assert.ok(schemas.StreamingAnalytics, "Missing StreamingAnalytics schema");
  assert.ok(schemas.CollectionList, "Missing CollectionList schema");
  assert.ok(requestBodies.ExperienceRollback, "Missing ExperienceRollback requestBody");
  assert.ok(requestBodies.ExperiencePageCreate, "Missing ExperiencePageCreate requestBody");
  assert.ok(requestBodies.ExperienceNavigationUpdate, "Missing ExperienceNavigationUpdate requestBody");
  assert.ok(requestBodies.ExperienceAppearanceUpdate, "Missing ExperienceAppearanceUpdate requestBody");
  assert.ok(schemas.ExperiencePageMeta, "Missing ExperiencePageMeta schema");
  assert.ok(schemas.ExperienceSection, "Missing ExperienceSection schema");
  assert.ok(schemas.ExperiencePageSummary?.properties?.pageName, "Missing pageName on ExperiencePageSummary");
  assert.ok(schemas.ExperiencePageSummary?.properties?.thumbnailUrl, "Missing thumbnailUrl on ExperiencePageSummary");
  assert.ok(schemas.ExperiencePageList, "Missing ExperiencePageList schema");
  assert.ok(schemas.ExperienceVersionList, "Missing ExperienceVersionList schema");
  assert.ok(schemas.ExperienceNavigationEnvelope, "Missing ExperienceNavigationEnvelope schema");
  assert.ok(schemas.ExperienceAppearanceEnvelope, "Missing ExperienceAppearanceEnvelope schema");
  assert.ok(schemas.ExperienceHeaderConfig, "Missing ExperienceHeaderConfig schema");
  assert.ok(schemas.ExperienceFooterConfig, "Missing ExperienceFooterConfig schema");
  assert.ok(schemas.ExperienceBootstrap, "Missing ExperienceBootstrap schema");
  const sectionTypes = schemas.ExperienceSection?.properties?.type?.enum ?? [];
  for (const requiredType of [
    "main_banner",
    "main_card_slider",
    "vertical_thumbnail_banner",
    "simple_banner",
    "collection_rail",
    "collection_grid",
    "top_ten_slider",
    "genre_tag_widget",
    "persons_card_rail",
    "tvshow_season",
    "tvshow_tab",
    "continue_watching",
  ]) {
    assert.ok(sectionTypes.includes(requiredType), `Missing section type ${requiredType}`);
  }
});
