import { describe, expect, it } from "vitest";
import { generateEphemeralEd25519Keys, signAccessToken } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createInMemoryTaxonomyRepository, createTaxonomyModule } from "./taxonomy.router.js";

const EDITOR_ID = "33333333-3333-4333-8333-333333333333";
const VIEWER_ID = "44444444-4444-4444-8444-444444444444";
const MISSING_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

async function setup() {
  const keys = generateEphemeralEd25519Keys();
  const repo = createInMemoryTaxonomyRepository({
    rolesByUserId: new Map([[EDITOR_ID, ["content_editor"]]]),
  });
  const app = await buildApp({
    config: loadConfig({
      NODE_ENV: "test",
      PORT: "4000",
      DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv",
      REDIS_URL: "redis://localhost:16379",
      LOG_LEVEL: "silent",
    }),
    postgresCheck: async () => true,
    redisCheck: async () => true,
    modulesDir: "__nonexistent_modules_dir__",
    extraModules: [createTaxonomyModule({ repository: repo, jwtPublicKeyPem: keys.publicKeyPem })],
  });

  const editorToken = signAccessToken(
    {
      sub: EDITOR_ID,
      tenantId: "00000000-0000-0000-0000-000000000001",
      roles: ["content_editor"],
      mfaVerified: true,
    },
    { privateKeyPem: keys.privateKeyPem },
  );
  const viewerToken = signAccessToken(
    {
      sub: VIEWER_ID,
      tenantId: "00000000-0000-0000-0000-000000000001",
      roles: ["viewer"],
      mfaVerified: true,
    },
    { privateKeyPem: keys.privateKeyPem },
  );

  return { app, repo, editorToken, viewerToken };
}

function auth(token: string) {
  return { authorization: `Bearer ${token}` };
}

describe("taxonomy module: persons, categories and tags", () => {
  it("creates, lists, updates and deletes a person with auto-slug and flat extras", async () => {
    const { app, repo, editorToken } = await setup();

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/admin/persons",
      headers: auth(editorToken),
      payload: {
        name: "Ada Lovelace",
        author: "Editorial",
        excerpt: "Pioneer",
        biography: "## Life\nFirst programmer.",
        knownAs: "Ada",
        placeOfBirth: "London",
        birthDate: "1815-12-10",
        awards: ["Honorary Degree"],
        personalData: { "Eye color": "Brown" },
      },
    });
    expect(created.statusCode).toBe(201);
    const person = created.json().data as {
      id: string;
      slug: string;
      status: string;
      awards: string[];
      personalData: Record<string, string>;
    };
    expect(person.slug).toBe("ada-lovelace");
    expect(person.status).toBe("draft");
    expect(person.awards).toEqual(["Honorary Degree"]);
    expect(person.personalData).toEqual({ "Eye color": "Brown" });

    const duplicate = await app.inject({
      method: "POST",
      url: "/api/v1/admin/persons",
      headers: auth(editorToken),
      payload: { name: "Ada Lovelace" },
    });
    expect(duplicate.statusCode).toBe(409);

    const updated = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/persons/${person.id}`,
      headers: auth(editorToken),
      payload: { status: "published", excerpt: "Mathematician" },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().data).toMatchObject({
      id: person.id,
      status: "published",
      excerpt: "Mathematician",
      slug: "ada-lovelace",
    });

    // Partial PATCH without status must preserve the published state.
    const partial = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/persons/${person.id}`,
      headers: auth(editorToken),
      payload: { knownAs: "Countess" },
    });
    expect(partial.statusCode).toBe(200);
    expect(partial.json().data).toMatchObject({
      id: person.id,
      status: "published",
      knownAs: "Countess",
      excerpt: "Mathematician",
    });

    const listed = await app.inject({
      method: "GET",
      url: "/api/v1/admin/persons?status=published&q=ada",
      headers: auth(editorToken),
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().data).toHaveLength(1);
    expect(listed.json().pagination.total).toBe(1);

    const removed = await app.inject({
      method: "DELETE",
      url: `/api/v1/admin/persons/${person.id}`,
      headers: auth(editorToken),
    });
    expect(removed.statusCode).toBe(204);

    const missing = await app.inject({
      method: "GET",
      url: `/api/v1/admin/persons/${person.id}`,
      headers: auth(editorToken),
    });
    expect(missing.statusCode).toBe(404);
    expect(repo.auditEvents.some((e) => e.action === "cms.person.create" && e.outcome === "success")).toBe(true);
  });

  it("bulk-deletes persons and reports per-id results without aborting the batch", async () => {
    const { app, editorToken } = await setup();
    const a = await app.inject({
      method: "POST",
      url: "/api/v1/admin/persons",
      headers: auth(editorToken),
      payload: { name: "Person One" },
    });
    const b = await app.inject({
      method: "POST",
      url: "/api/v1/admin/persons",
      headers: auth(editorToken),
      payload: { name: "Person Two" },
    });
    const ids = [a.json().data.id as string, MISSING_ID, b.json().data.id as string];

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/persons/bulk-delete",
      headers: auth(editorToken),
      payload: { ids },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toEqual([
      { id: ids[0], status: "deleted" },
      { id: MISSING_ID, status: "error", error: "Person not found" },
      { id: ids[2], status: "deleted" },
    ]);
  });

  it("denies viewers with 403 and audits the denied attempt", async () => {
    const { app, repo, viewerToken } = await setup();
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/admin/persons",
      headers: auth(viewerToken),
    });
    expect(res.statusCode).toBe(403);
    const write = await app.inject({
      method: "POST",
      url: "/api/v1/admin/tags",
      headers: auth(viewerToken),
      payload: { name: "Blocked" },
    });
    expect(write.statusCode).toBe(403);
    expect(repo.auditEvents.filter((e) => e.outcome === "denied")).toHaveLength(2);
  });

  it("rejects unknown fields with strict validation", async () => {
    const { app, editorToken } = await setup();
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/admin/tags",
      headers: auth(editorToken),
      payload: { name: "Action", unexpected: true },
    });
    expect(res.statusCode).toBe(400);
  });

  it("manages categories with parent links and blocks self/descendant cycles", async () => {
    const { app, editorToken } = await setup();
    const parent = await app.inject({
      method: "POST",
      url: "/api/v1/admin/categories",
      headers: auth(editorToken),
      payload: { name: "People", description: "Persons" },
    });
    expect(parent.statusCode).toBe(201);
    const parentId = parent.json().data.id as string;
    expect(parent.json().data.slug).toBe("people");

    const child = await app.inject({
      method: "POST",
      url: "/api/v1/admin/categories",
      headers: auth(editorToken),
      payload: { name: "Directors", parentId },
    });
    expect(child.statusCode).toBe(201);
    expect(child.json().data.parentId).toBe(parentId);
    const childId = child.json().data.id as string;

    const selfCycle = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/categories/${parentId}`,
      headers: auth(editorToken),
      payload: { parentId },
    });
    expect(selfCycle.statusCode).toBe(400);

    const descendantCycle = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/categories/${parentId}`,
      headers: auth(editorToken),
      payload: { parentId: childId },
    });
    expect(descendantCycle.statusCode).toBe(400);

    const badParent = await app.inject({
      method: "POST",
      url: "/api/v1/admin/categories",
      headers: auth(editorToken),
      payload: { name: "Orphans", parentId: MISSING_ID },
    });
    expect(badParent.statusCode).toBe(400);

    const listed = await app.inject({
      method: "GET",
      url: "/api/v1/admin/categories?q=direct",
      headers: auth(editorToken),
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().data).toHaveLength(1);
  });

  it("creates, updates, rejects duplicate slugs and bulk-deletes tags", async () => {
    const { app, editorToken } = await setup();
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/admin/tags",
      headers: auth(editorToken),
      payload: { name: "Sci Fi" },
    });
    expect(created.statusCode).toBe(201);
    const tag = created.json().data as { id: string; slug: string };
    expect(tag.slug).toBe("sci-fi");

    const dup = await app.inject({
      method: "POST",
      url: "/api/v1/admin/tags",
      headers: auth(editorToken),
      payload: { name: "Other", slug: tag.slug },
    });
    expect(dup.statusCode).toBe(409);

    const updated = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/tags/${tag.id}`,
      headers: auth(editorToken),
      payload: { name: "Science Fiction", slug: "science-fiction" },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().data.slug).toBe("science-fiction");

    const bulk = await app.inject({
      method: "POST",
      url: "/api/v1/admin/tags/bulk-delete",
      headers: auth(editorToken),
      payload: { ids: [tag.id, MISSING_ID] },
    });
    expect(bulk.statusCode).toBe(200);
    expect(bulk.json().data).toEqual([
      { id: tag.id, status: "deleted" },
      { id: MISSING_ID, status: "error", error: "Tag not found" },
    ]);
  });
});
