import type { AccessTokenClaims } from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import type {
  CategoryUpdateInput,
  CategoryWriteInput,
  GenreUpdateInput,
  GenreWriteInput,
  PersonListQuery,
  PersonUpdateInput,
  PersonWriteInput,
  TagUpdateInput,
  TagWriteInput,
  TaxonomyListQuery,
} from "./taxonomy.schema.js";
import type {
  CategoryRecord,
  GenreRecord,
  PersonRecord,
  TagRecord,
  TaxonomyAuditInput,
  TaxonomyRepository,
} from "./taxonomy.repository.js";

const EDITOR_ROLES = ["content_editor", "reviewer_publisher", "super_admin"] as const;

function hasRole(roles: string[], allowed: readonly string[]): boolean {
  return roles.some((r) => allowed.includes(r));
}

export function slugifyTaxonomy(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160) || "item";
}

function serializePerson(p: PersonRecord) {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    author: p.author,
    status: p.status,
    excerpt: p.excerpt,
    biography: p.biography,
    thumbnailUrl: p.thumbnailUrl,
    knownAs: p.knownAs,
    placeOfBirth: p.placeOfBirth,
    birthDate: p.birthDate,
    deathDate: p.deathDate,
    seoDescription: p.seoDescription,
    categoryId: p.categoryId,
    tagIds: p.tagIds,
    awards: p.awards,
    officialSite: p.officialSite,
    height: p.height,
    personalData: p.personalData,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function serializeCategory(c: CategoryRecord) {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    parentId: c.parentId,
    description: c.description,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

function serializeTag(t: TagRecord) {
  return {
    id: t.id,
    name: t.name,
    slug: t.slug,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

function serializeGenre(g: GenreRecord) {
  return {
    id: g.id,
    name: g.name,
    slug: g.slug,
    description: g.description,
    createdAt: g.createdAt.toISOString(),
    updatedAt: g.updatedAt.toISOString(),
  };
}

function buildPagination(total: number, page: number, limit: number) {
  return { total, page, limit, pages: total === 0 ? 0 : Math.ceil(total / limit) };
}

function translateError(err: unknown): never {
  if (err instanceof AppError) throw err;
  if (err instanceof Error) {
    if (err.message === "DUPLICATE_SLUG") {
      throw new AppError(409, "ERR_CONFLICT", "Slug already exists");
    }
    if (err.message === "PARENT_NOT_FOUND") {
      throw new AppError(400, "ERR_VALIDATION", "Parent category not found");
    }
    if (err.message === "CATEGORY_NOT_FOUND") {
      throw new AppError(400, "ERR_VALIDATION", "Category not found");
    }
  }
  throw err;
}

export class TaxonomyService {
  constructor(private readonly repository: TaxonomyRepository) {}

  private async requireRole(
    claims: AccessTokenClaims,
    action: string,
    targetType: string,
    targetId: string | null,
    correlationId: string,
  ): Promise<string[]> {
    const dbRoles = await this.repository.getUserRoles(claims.sub);
    const roles = Array.from(new Set([...claims.roles, ...dbRoles]));
    if (!hasRole(roles, EDITOR_ROLES)) {
      await this.repository.insertAuditEvent({
        actorUserId: claims.sub,
        actorRole: roles[0] ?? "viewer",
        action,
        targetType,
        targetId,
        correlationId,
        outcome: "denied",
        metadataRedacted: { reason: "ERR_FORBIDDEN" },
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Insufficient role for content operation");
    }
    return roles;
  }

  private async audit(
    input: Omit<TaxonomyAuditInput, "actorRole"> & { roles: string[] },
  ): Promise<void> {
    const { roles, ...rest } = input;
    await this.repository.insertAuditEvent({ ...rest, actorRole: roles[0] ?? "content_editor" });
  }

  // ---------------------------------------------------------------- Persons
  async listPersons(input: { claims: AccessTokenClaims; query: PersonListQuery; correlationId: string }) {
    await this.requireRole(input.claims, "cms.person.list", "person", null, input.correlationId);
    const res = await this.repository.listPersons(input.query);
    return {
      data: res.items.map(serializePerson),
      pagination: buildPagination(res.total, input.query.page, input.query.limit),
    };
  }

  async getPerson(input: { claims: AccessTokenClaims; id: string; correlationId: string }) {
    await this.requireRole(input.claims, "cms.person.get", "person", input.id, input.correlationId);
    const person = await this.repository.getPersonById(input.id);
    if (!person) throw new AppError(404, "ERR_NOT_FOUND", "Person not found");
    return { data: serializePerson(person) };
  }

  async createPerson(input: {
    claims: AccessTokenClaims;
    body: PersonWriteInput;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, "cms.person.create", "person", null, input.correlationId);
    try {
      const slug = input.body.slug?.trim() || slugifyTaxonomy(input.body.name);
      const created = await this.repository.createPerson({ ...input.body, slug });
      await this.audit({
        roles,
        actorUserId: input.claims.sub,
        action: "cms.person.create",
        targetType: "person",
        targetId: created.id,
        correlationId: input.correlationId,
        outcome: "success",
        metadataRedacted: { slug: created.slug, name: created.name },
      });
      return { data: serializePerson(created) };
    } catch (err) {
      translateError(err);
    }
  }

  async updatePerson(input: {
    claims: AccessTokenClaims;
    id: string;
    body: PersonUpdateInput;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, "cms.person.update", "person", input.id, input.correlationId);
    try {
      const updated = await this.repository.updatePerson(input.id, input.body);
      if (!updated) throw new AppError(404, "ERR_NOT_FOUND", "Person not found");
      await this.audit({
        roles,
        actorUserId: input.claims.sub,
        action: "cms.person.update",
        targetType: "person",
        targetId: updated.id,
        correlationId: input.correlationId,
        outcome: "success",
        metadataRedacted: { slug: updated.slug },
      });
      return { data: serializePerson(updated) };
    } catch (err) {
      translateError(err);
    }
  }

  async deletePerson(input: { claims: AccessTokenClaims; id: string; correlationId: string }) {
    const roles = await this.requireRole(input.claims, "cms.person.delete", "person", input.id, input.correlationId);
    const deleted = await this.repository.deletePerson(input.id);
    if (!deleted) throw new AppError(404, "ERR_NOT_FOUND", "Person not found");
    await this.audit({
      roles,
      actorUserId: input.claims.sub,
      action: "cms.person.delete",
      targetType: "person",
      targetId: input.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: {},
    });
  }

  async bulkDeletePersons(input: { claims: AccessTokenClaims; ids: string[]; correlationId: string }) {
    const roles = await this.requireRole(input.claims, "cms.person.bulk_delete", "person", null, input.correlationId);
    const results: Array<{ id: string; status: "deleted" | "error"; error?: string }> = [];
    for (const id of input.ids) {
      const ok = await this.repository.deletePerson(id);
      results.push(ok ? { id, status: "deleted" } : { id, status: "error", error: "Person not found" });
    }
    await this.audit({
      roles,
      actorUserId: input.claims.sub,
      action: "cms.person.bulk_delete",
      targetType: "person",
      targetId: null,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: {
        requested: input.ids.length,
        deleted: results.filter((r) => r.status === "deleted").length,
      },
    });
    return { data: results };
  }

  // ------------------------------------------------------------- Categories
  async listCategories(input: { claims: AccessTokenClaims; query: TaxonomyListQuery; correlationId: string }) {
    await this.requireRole(input.claims, "cms.category.list", "category", null, input.correlationId);
    const items = await this.repository.listCategories(input.query);
    return { data: items.map(serializeCategory) };
  }

  async getCategory(input: { claims: AccessTokenClaims; id: string; correlationId: string }) {
    await this.requireRole(input.claims, "cms.category.get", "category", input.id, input.correlationId);
    const category = await this.repository.getCategoryById(input.id);
    if (!category) throw new AppError(404, "ERR_NOT_FOUND", "Category not found");
    return { data: serializeCategory(category) };
  }

  async createCategory(input: {
    claims: AccessTokenClaims;
    body: CategoryWriteInput;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, "cms.category.create", "category", null, input.correlationId);
    try {
      const slug = input.body.slug?.trim() || slugifyTaxonomy(input.body.name);
      const created = await this.repository.createCategory({ ...input.body, slug });
      await this.audit({
        roles,
        actorUserId: input.claims.sub,
        action: "cms.category.create",
        targetType: "category",
        targetId: created.id,
        correlationId: input.correlationId,
        outcome: "success",
        metadataRedacted: { slug: created.slug },
      });
      return { data: serializeCategory(created) };
    } catch (err) {
      translateError(err);
    }
  }

  private async assertNoCategoryCycle(id: string, proposedParentId: string | null | undefined): Promise<void> {
    if (!proposedParentId) return;
    if (proposedParentId === id) {
      throw new AppError(400, "ERR_VALIDATION", "A category cannot be its own parent");
    }
    const all = await this.repository.listCategories({ page: 1, limit: 200 });
    const byId = new Map(all.map((c) => [c.id, c]));
    let cursor: string | null = proposedParentId;
    const seen = new Set<string>();
    while (cursor) {
      if (cursor === id) {
        throw new AppError(400, "ERR_VALIDATION", "Parent category would create a cycle");
      }
      if (seen.has(cursor)) break;
      seen.add(cursor);
      cursor = byId.get(cursor)?.parentId ?? null;
    }
  }

  async updateCategory(input: {
    claims: AccessTokenClaims;
    id: string;
    body: CategoryUpdateInput;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, "cms.category.update", "category", input.id, input.correlationId);
    const existing = await this.repository.getCategoryById(input.id);
    if (!existing) throw new AppError(404, "ERR_NOT_FOUND", "Category not found");
    if (input.body.parentId !== undefined) {
      await this.assertNoCategoryCycle(input.id, input.body.parentId);
    }
    try {
      const updated = await this.repository.updateCategory(input.id, input.body);
      if (!updated) throw new AppError(404, "ERR_NOT_FOUND", "Category not found");
      await this.audit({
        roles,
        actorUserId: input.claims.sub,
        action: "cms.category.update",
        targetType: "category",
        targetId: updated.id,
        correlationId: input.correlationId,
        outcome: "success",
        metadataRedacted: { slug: updated.slug },
      });
      return { data: serializeCategory(updated) };
    } catch (err) {
      translateError(err);
    }
  }

  async deleteCategory(input: { claims: AccessTokenClaims; id: string; correlationId: string }) {
    const roles = await this.requireRole(input.claims, "cms.category.delete", "category", input.id, input.correlationId);
    const deleted = await this.repository.deleteCategory(input.id);
    if (!deleted) throw new AppError(404, "ERR_NOT_FOUND", "Category not found");
    await this.audit({
      roles,
      actorUserId: input.claims.sub,
      action: "cms.category.delete",
      targetType: "category",
      targetId: input.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: {},
    });
  }

  async bulkDeleteCategories(input: { claims: AccessTokenClaims; ids: string[]; correlationId: string }) {
    const roles = await this.requireRole(input.claims, "cms.category.bulk_delete", "category", null, input.correlationId);
    const results: Array<{ id: string; status: "deleted" | "error"; error?: string }> = [];
    for (const id of input.ids) {
      const ok = await this.repository.deleteCategory(id);
      results.push(ok ? { id, status: "deleted" } : { id, status: "error", error: "Category not found" });
    }
    await this.audit({
      roles,
      actorUserId: input.claims.sub,
      action: "cms.category.bulk_delete",
      targetType: "category",
      targetId: null,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: {
        requested: input.ids.length,
        deleted: results.filter((r) => r.status === "deleted").length,
      },
    });
    return { data: results };
  }

  // ------------------------------------------------------------------- Tags
  async listTags(input: { claims: AccessTokenClaims; query: TaxonomyListQuery; correlationId: string }) {
    await this.requireRole(input.claims, "cms.tag.list", "tag", null, input.correlationId);
    const items = await this.repository.listTags(input.query);
    return { data: items.map(serializeTag) };
  }

  async getTag(input: { claims: AccessTokenClaims; id: string; correlationId: string }) {
    await this.requireRole(input.claims, "cms.tag.get", "tag", input.id, input.correlationId);
    const tag = await this.repository.getTagById(input.id);
    if (!tag) throw new AppError(404, "ERR_NOT_FOUND", "Tag not found");
    return { data: serializeTag(tag) };
  }

  async createTag(input: { claims: AccessTokenClaims; body: TagWriteInput; correlationId: string }) {
    const roles = await this.requireRole(input.claims, "cms.tag.create", "tag", null, input.correlationId);
    try {
      const slug = input.body.slug?.trim() || slugifyTaxonomy(input.body.name);
      const created = await this.repository.createTag({ ...input.body, slug });
      await this.audit({
        roles,
        actorUserId: input.claims.sub,
        action: "cms.tag.create",
        targetType: "tag",
        targetId: created.id,
        correlationId: input.correlationId,
        outcome: "success",
        metadataRedacted: { slug: created.slug },
      });
      return { data: serializeTag(created) };
    } catch (err) {
      translateError(err);
    }
  }

  async updateTag(input: {
    claims: AccessTokenClaims;
    id: string;
    body: TagUpdateInput;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, "cms.tag.update", "tag", input.id, input.correlationId);
    try {
      const updated = await this.repository.updateTag(input.id, input.body);
      if (!updated) throw new AppError(404, "ERR_NOT_FOUND", "Tag not found");
      await this.audit({
        roles,
        actorUserId: input.claims.sub,
        action: "cms.tag.update",
        targetType: "tag",
        targetId: updated.id,
        correlationId: input.correlationId,
        outcome: "success",
        metadataRedacted: { slug: updated.slug },
      });
      return { data: serializeTag(updated) };
    } catch (err) {
      translateError(err);
    }
  }

  async deleteTag(input: { claims: AccessTokenClaims; id: string; correlationId: string }) {
    const roles = await this.requireRole(input.claims, "cms.tag.delete", "tag", input.id, input.correlationId);
    const deleted = await this.repository.deleteTag(input.id);
    if (!deleted) throw new AppError(404, "ERR_NOT_FOUND", "Tag not found");
    await this.audit({
      roles,
      actorUserId: input.claims.sub,
      action: "cms.tag.delete",
      targetType: "tag",
      targetId: input.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: {},
    });
  }

  async bulkDeleteTags(input: { claims: AccessTokenClaims; ids: string[]; correlationId: string }) {
    const roles = await this.requireRole(input.claims, "cms.tag.bulk_delete", "tag", null, input.correlationId);
    const results: Array<{ id: string; status: "deleted" | "error"; error?: string }> = [];
    for (const id of input.ids) {
      const ok = await this.repository.deleteTag(id);
      results.push(ok ? { id, status: "deleted" } : { id, status: "error", error: "Tag not found" });
    }
    await this.audit({
      roles,
      actorUserId: input.claims.sub,
      action: "cms.tag.bulk_delete",
      targetType: "tag",
      targetId: null,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: {
        requested: input.ids.length,
        deleted: results.filter((r) => r.status === "deleted").length,
      },
    });
    return { data: results };
  }

  // ---------------------------------------------------------------- Genres (CR-037)
  async listGenres(input: { claims: AccessTokenClaims; query: TaxonomyListQuery; correlationId: string }) {
    await this.requireRole(input.claims, "cms.genre.list", "genre", null, input.correlationId);
    const items = await this.repository.listGenres(input.query);
    return { data: items.map(serializeGenre) };
  }

  async getGenre(input: { claims: AccessTokenClaims; id: string; correlationId: string }) {
    await this.requireRole(input.claims, "cms.genre.get", "genre", input.id, input.correlationId);
    const genre = await this.repository.getGenreById(input.id);
    if (!genre) throw new AppError(404, "ERR_NOT_FOUND", "Genre not found");
    return { data: serializeGenre(genre) };
  }

  async createGenre(input: { claims: AccessTokenClaims; body: GenreWriteInput; correlationId: string }) {
    const roles = await this.requireRole(input.claims, "cms.genre.create", "genre", null, input.correlationId);
    try {
      const slug = input.body.slug?.trim() || slugifyTaxonomy(input.body.name);
      const created = await this.repository.createGenre({ ...input.body, slug });
      await this.audit({
        roles,
        actorUserId: input.claims.sub,
        action: "cms.genre.create",
        targetType: "genre",
        targetId: created.id,
        correlationId: input.correlationId,
        outcome: "success",
        metadataRedacted: { slug: created.slug },
      });
      return { data: serializeGenre(created) };
    } catch (err) {
      translateError(err);
    }
  }

  async updateGenre(input: {
    claims: AccessTokenClaims;
    id: string;
    body: GenreUpdateInput;
    correlationId: string;
  }) {
    const roles = await this.requireRole(input.claims, "cms.genre.update", "genre", input.id, input.correlationId);
    try {
      const updated = await this.repository.updateGenre(input.id, input.body);
      if (!updated) throw new AppError(404, "ERR_NOT_FOUND", "Genre not found");
      await this.audit({
        roles,
        actorUserId: input.claims.sub,
        action: "cms.genre.update",
        targetType: "genre",
        targetId: updated.id,
        correlationId: input.correlationId,
        outcome: "success",
        metadataRedacted: { slug: updated.slug },
      });
      return { data: serializeGenre(updated) };
    } catch (err) {
      translateError(err);
    }
  }

  async deleteGenre(input: { claims: AccessTokenClaims; id: string; correlationId: string }) {
    const roles = await this.requireRole(input.claims, "cms.genre.delete", "genre", input.id, input.correlationId);
    const deleted = await this.repository.deleteGenre(input.id);
    if (!deleted) throw new AppError(404, "ERR_NOT_FOUND", "Genre not found");
    await this.audit({
      roles,
      actorUserId: input.claims.sub,
      action: "cms.genre.delete",
      targetType: "genre",
      targetId: input.id,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: {},
    });
  }

  async bulkDeleteGenres(input: { claims: AccessTokenClaims; ids: string[]; correlationId: string }) {
    const roles = await this.requireRole(input.claims, "cms.genre.bulk_delete", "genre", null, input.correlationId);
    const results: Array<{ id: string; status: "deleted" | "error"; error?: string }> = [];
    for (const id of input.ids) {
      const ok = await this.repository.deleteGenre(id);
      results.push(ok ? { id, status: "deleted" } : { id, status: "error", error: "Genre not found" });
    }
    await this.audit({
      roles,
      actorUserId: input.claims.sub,
      action: "cms.genre.bulk_delete",
      targetType: "genre",
      targetId: null,
      correlationId: input.correlationId,
      outcome: "success",
      metadataRedacted: {
        requested: input.ids.length,
        deleted: results.filter((r) => r.status === "deleted").length,
      },
    });
    return { data: results };
  }
}
