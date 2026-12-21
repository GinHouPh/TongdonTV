import crypto from "node:crypto";
import type { Pool } from "pg";
import type {
  CategoryUpdateInput,
  CategoryWriteInput,
  GenreUpdateInput,
  GenreWriteInput,
  PersonListQuery,
  PersonStatus,
  PersonUpdateInput,
  PersonWriteInput,
  TagUpdateInput,
  TagWriteInput,
  TaxonomyListQuery,
} from "./taxonomy.schema.js";

export interface PersonRecord {
  id: string;
  name: string;
  slug: string;
  author: string | null;
  status: PersonStatus;
  excerpt: string | null;
  biography: string | null;
  thumbnailUrl: string | null;
  knownAs: string | null;
  placeOfBirth: string | null;
  birthDate: string | null;
  deathDate: string | null;
  seoDescription: string | null;
  categoryId: string | null;
  tagIds: string[];
  awards: string[];
  officialSite: string | null;
  height: string | null;
  personalData: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TagRecord {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
}

// CR-037: managed Genre item (titles assign genres by name via titles.genres jsonb).
export interface GenreRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaxonomyAuditInput {
  actorUserId: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  correlationId: string;
  outcome: "success" | "denied" | "failure";
  metadataRedacted: Record<string, unknown>;
}

export interface TaxonomyRepository {
  getUserRoles(userId: string): Promise<string[]>;
  insertAuditEvent(input: TaxonomyAuditInput): Promise<void>;

  listPersons(query: PersonListQuery): Promise<{ items: PersonRecord[]; total: number }>;
  getPersonById(id: string): Promise<PersonRecord | null>;
  createPerson(input: PersonWriteInput & { slug: string }): Promise<PersonRecord>;
  updatePerson(id: string, input: PersonUpdateInput): Promise<PersonRecord | null>;
  deletePerson(id: string): Promise<boolean>;

  listCategories(query: TaxonomyListQuery): Promise<CategoryRecord[]>;
  getCategoryById(id: string): Promise<CategoryRecord | null>;
  createCategory(input: CategoryWriteInput & { slug: string }): Promise<CategoryRecord>;
  updateCategory(id: string, input: CategoryUpdateInput): Promise<CategoryRecord | null>;
  deleteCategory(id: string): Promise<boolean>;

  listTags(query: TaxonomyListQuery): Promise<TagRecord[]>;
  getTagById(id: string): Promise<TagRecord | null>;
  createTag(input: TagWriteInput & { slug: string }): Promise<TagRecord>;
  updateTag(id: string, input: TagUpdateInput): Promise<TagRecord | null>;
  deleteTag(id: string): Promise<boolean>;

  listGenres(query: TaxonomyListQuery): Promise<GenreRecord[]>;
  getGenreById(id: string): Promise<GenreRecord | null>;
  createGenre(input: GenreWriteInput & { slug: string }): Promise<GenreRecord>;
  updateGenre(id: string, input: GenreUpdateInput): Promise<GenreRecord | null>;
  deleteGenre(id: string): Promise<boolean>;
  /** Distinct genres currently assigned on titles (jsonb), for usage counts. */
  listAssignedGenreNames(): Promise<string[]>;
}

function clonePerson(p: PersonRecord): PersonRecord {
  return { ...p, tagIds: [...p.tagIds], awards: [...p.awards], personalData: { ...p.personalData } };
}

export class InMemoryTaxonomyRepository implements TaxonomyRepository {
  private readonly persons = new Map<string, PersonRecord>();
  private readonly categories = new Map<string, CategoryRecord>();
  private readonly tags = new Map<string, TagRecord>();
  private readonly genres = new Map<string, GenreRecord>();
  private readonly rolesByUserId: Map<string, string[]>;
  readonly auditEvents: TaxonomyAuditInput[] = [];

  constructor(options: { rolesByUserId?: Map<string, string[]> } = {}) {
    this.rolesByUserId = options.rolesByUserId ?? new Map();
  }

  async getUserRoles(userId: string): Promise<string[]> {
    return this.rolesByUserId.get(userId) ?? [];
  }

  async insertAuditEvent(input: TaxonomyAuditInput): Promise<void> {
    this.auditEvents.push(input);
  }

  async listPersons(query: PersonListQuery) {
    let items = Array.from(this.persons.values());
    if (query.q) {
      const needle = query.q.toLowerCase();
      items = items.filter((p) =>
        [p.name, p.knownAs ?? "", p.excerpt ?? "", p.slug].some((v) => v.toLowerCase().includes(needle)),
      );
    }
    if (query.status) items = items.filter((p) => p.status === query.status);
    if (query.categoryId) items = items.filter((p) => p.categoryId === query.categoryId);
    if (query.tagId) items = items.filter((p) => p.tagIds.includes(query.tagId!));
    const dir = query.order === "desc" ? -1 : 1;
    items.sort((a, b) => {
      switch (query.sort) {
        case "createdAt":
          return (a.createdAt.getTime() - b.createdAt.getTime()) * dir;
        case "updatedAt":
          return (a.updatedAt.getTime() - b.updatedAt.getTime()) * dir;
        case "status":
          return a.status.localeCompare(b.status) * dir;
        default:
          return a.name.localeCompare(b.name) * dir;
      }
    });
    const total = items.length;
    const start = (query.page - 1) * query.limit;
    return { items: items.slice(start, start + query.limit).map(clonePerson), total };
  }

  async getPersonById(id: string) {
    const p = this.persons.get(id);
    return p ? clonePerson(p) : null;
  }

  async createPerson(input: PersonWriteInput & { slug: string }) {
    if (Array.from(this.persons.values()).some((p) => p.slug === input.slug)) {
      throw new Error("DUPLICATE_SLUG");
    }
    if (input.categoryId && !this.categories.has(input.categoryId)) {
      throw new Error("CATEGORY_NOT_FOUND");
    }
    const now = new Date();
    const rec: PersonRecord = {
      id: crypto.randomUUID(),
      name: input.name,
      slug: input.slug,
      author: input.author ?? null,
      status: input.status ?? "draft",
      excerpt: input.excerpt ?? null,
      biography: input.biography ?? null,
      thumbnailUrl: input.thumbnailUrl ?? null,
      knownAs: input.knownAs ?? null,
      placeOfBirth: input.placeOfBirth ?? null,
      birthDate: input.birthDate ?? null,
      deathDate: input.deathDate ?? null,
      seoDescription: input.seoDescription ?? null,
      categoryId: input.categoryId ?? null,
      tagIds: input.tagIds ?? [],
      awards: input.awards ?? [],
      officialSite: input.officialSite ?? null,
      height: input.height ?? null,
      personalData: input.personalData ?? {},
      createdAt: now,
      updatedAt: now,
    };
    this.persons.set(rec.id, rec);
    return clonePerson(rec);
  }

  async updatePerson(id: string, input: PersonUpdateInput) {
    const existing = this.persons.get(id);
    if (!existing) return null;
    if (input.slug && input.slug !== existing.slug) {
      if (Array.from(this.persons.values()).some((p) => p.id !== id && p.slug === input.slug)) {
        throw new Error("DUPLICATE_SLUG");
      }
    }
    if (input.categoryId && !this.categories.has(input.categoryId)) {
      throw new Error("CATEGORY_NOT_FOUND");
    }
    const next: PersonRecord = {
      ...existing,
      name: input.name ?? existing.name,
      slug: input.slug ?? existing.slug,
      author: input.author === undefined ? existing.author : input.author,
      status: input.status ?? existing.status,
      excerpt: input.excerpt === undefined ? existing.excerpt : input.excerpt,
      biography: input.biography === undefined ? existing.biography : input.biography,
      thumbnailUrl: input.thumbnailUrl === undefined ? existing.thumbnailUrl : input.thumbnailUrl,
      knownAs: input.knownAs === undefined ? existing.knownAs : input.knownAs,
      placeOfBirth: input.placeOfBirth === undefined ? existing.placeOfBirth : input.placeOfBirth,
      birthDate: input.birthDate === undefined ? existing.birthDate : input.birthDate,
      deathDate: input.deathDate === undefined ? existing.deathDate : input.deathDate,
      seoDescription: input.seoDescription === undefined ? existing.seoDescription : input.seoDescription,
      categoryId: input.categoryId === undefined ? existing.categoryId : input.categoryId,
      tagIds: input.tagIds ?? existing.tagIds,
      awards: input.awards ?? existing.awards,
      officialSite: input.officialSite === undefined ? existing.officialSite : input.officialSite,
      height: input.height === undefined ? existing.height : input.height,
      personalData: input.personalData ?? existing.personalData,
      updatedAt: new Date(),
    };
    this.persons.set(id, next);
    return clonePerson(next);
  }

  async deletePerson(id: string) {
    return this.persons.delete(id);
  }

  async listCategories(query: TaxonomyListQuery) {
    let items = Array.from(this.categories.values());
    if (query.q) {
      const needle = query.q.toLowerCase();
      items = items.filter((c) =>
        [c.name, c.slug, c.description ?? ""].some((v) => v.toLowerCase().includes(needle)),
      );
    }
    return items.sort((a, b) => a.name.localeCompare(b.name));
  }

  async getCategoryById(id: string) {
    return this.categories.get(id) ?? null;
  }

  async createCategory(input: CategoryWriteInput & { slug: string }) {
    if (Array.from(this.categories.values()).some((c) => c.slug === input.slug)) {
      throw new Error("DUPLICATE_SLUG");
    }
    if (input.parentId && !this.categories.has(input.parentId)) {
      throw new Error("PARENT_NOT_FOUND");
    }
    const now = new Date();
    const rec: CategoryRecord = {
      id: crypto.randomUUID(),
      name: input.name,
      slug: input.slug,
      parentId: input.parentId ?? null,
      description: input.description ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.categories.set(rec.id, rec);
    return rec;
  }

  async updateCategory(id: string, input: CategoryUpdateInput) {
    const existing = this.categories.get(id);
    if (!existing) return null;
    if (input.slug && input.slug !== existing.slug) {
      if (Array.from(this.categories.values()).some((c) => c.id !== id && c.slug === input.slug)) {
        throw new Error("DUPLICATE_SLUG");
      }
    }
    if (input.parentId && !this.categories.has(input.parentId)) {
      throw new Error("PARENT_NOT_FOUND");
    }
    const next: CategoryRecord = {
      ...existing,
      name: input.name ?? existing.name,
      slug: input.slug ?? existing.slug,
      parentId: input.parentId === undefined ? existing.parentId : input.parentId,
      description: input.description === undefined ? existing.description : input.description,
      updatedAt: new Date(),
    };
    this.categories.set(id, next);
    return next;
  }

  async deleteCategory(id: string) {
    if (!this.categories.delete(id)) return false;
    for (const c of this.categories.values()) {
      if (c.parentId === id) c.parentId = null;
    }
    for (const p of this.persons.values()) {
      if (p.categoryId === id) p.categoryId = null;
    }
    return true;
  }

  async listTags(query: TaxonomyListQuery) {
    let items = Array.from(this.tags.values());
    if (query.q) {
      const needle = query.q.toLowerCase();
      items = items.filter((t) => t.name.toLowerCase().includes(needle) || t.slug.includes(needle));
    }
    return items.sort((a, b) => a.name.localeCompare(b.name));
  }

  async getTagById(id: string) {
    return this.tags.get(id) ?? null;
  }

  async createTag(input: TagWriteInput & { slug: string }) {
    if (Array.from(this.tags.values()).some((t) => t.slug === input.slug)) {
      throw new Error("DUPLICATE_SLUG");
    }
    const now = new Date();
    const rec: TagRecord = {
      id: crypto.randomUUID(),
      name: input.name,
      slug: input.slug,
      createdAt: now,
      updatedAt: now,
    };
    this.tags.set(rec.id, rec);
    return rec;
  }

  async updateTag(id: string, input: TagUpdateInput) {
    const existing = this.tags.get(id);
    if (!existing) return null;
    if (input.slug && input.slug !== existing.slug) {
      if (Array.from(this.tags.values()).some((t) => t.id !== id && t.slug === input.slug)) {
        throw new Error("DUPLICATE_SLUG");
      }
    }
    const next: TagRecord = {
      ...existing,
      name: input.name ?? existing.name,
      slug: input.slug ?? existing.slug,
      updatedAt: new Date(),
    };
    this.tags.set(id, next);
    return next;
  }

  async deleteTag(id: string) {
    return this.tags.delete(id);
  }

  async listGenres(query: TaxonomyListQuery) {
    let items = Array.from(this.genres.values());
    if (query.q) {
      const needle = query.q.toLowerCase();
      items = items.filter(
        (g) => g.name.toLowerCase().includes(needle) || g.slug.includes(needle),
      );
    }
    return items.sort((a, b) => a.name.localeCompare(b.name));
  }

  async getGenreById(id: string) {
    return this.genres.get(id) ?? null;
  }

  async createGenre(input: GenreWriteInput & { slug: string }) {
    if (Array.from(this.genres.values()).some((g) => g.slug === input.slug)) {
      throw new Error("DUPLICATE_SLUG");
    }
    const now = new Date();
    const rec: GenreRecord = {
      id: crypto.randomUUID(),
      name: input.name,
      slug: input.slug,
      description: input.description ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.genres.set(rec.id, rec);
    return rec;
  }

  async updateGenre(id: string, input: GenreUpdateInput) {
    const existing = this.genres.get(id);
    if (!existing) return null;
    if (input.slug && input.slug !== existing.slug) {
      if (Array.from(this.genres.values()).some((g) => g.id !== id && g.slug === input.slug)) {
        throw new Error("DUPLICATE_SLUG");
      }
    }
    const next: GenreRecord = {
      ...existing,
      name: input.name ?? existing.name,
      slug: input.slug ?? existing.slug,
      description: input.description === undefined ? existing.description : input.description,
      updatedAt: new Date(),
    };
    this.genres.set(id, next);
    return next;
  }

  async deleteGenre(id: string) {
    return this.genres.delete(id);
  }

  async listAssignedGenreNames() {
    return Array.from(this.genres.values()).map((g) => g.name);
  }
}

interface PersonRow {
  id: string;
  name: string;
  slug: string;
  author: string | null;
  status: PersonStatus;
  excerpt: string | null;
  biography: string | null;
  thumbnail_url: string | null;
  known_as: string | null;
  place_of_birth: string | null;
  birth_date: string | Date | null;
  death_date: string | Date | null;
  seo_description: string | null;
  category_id: string | null;
  tag_ids: unknown;
  awards: unknown;
  official_site: string | null;
  height: string | null;
  personal_data: unknown;
  created_at: Date;
  updated_at: Date;
}

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  description: string | null;
  created_at: Date;
  updated_at: Date;
}

interface TagRow {
  id: string;
  name: string;
  slug: string;
  created_at: Date;
  updated_at: Date;
}

interface GenreRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  created_at: Date;
  updated_at: Date;
}

const PERSON_COLUMNS =
  "id, name, slug, author, status, excerpt, biography, thumbnail_url, known_as, place_of_birth, birth_date, death_date, seo_description, category_id, tag_ids, awards, official_site, height, personal_data, created_at, updated_at";

function toDateOnly(value: string | Date | null): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    // pg decodes DATE columns as local midnight; format local components so
    // the YYYY-MM-DD value never shifts a day in non-UTC timezones.
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return value.slice(0, 10);
}

function asStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : [];
}

function asStringRecord(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

function mapPerson(row: PersonRow): PersonRecord {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    author: row.author,
    status: row.status,
    excerpt: row.excerpt,
    biography: row.biography,
    thumbnailUrl: row.thumbnail_url,
    knownAs: row.known_as,
    placeOfBirth: row.place_of_birth,
    birthDate: toDateOnly(row.birth_date),
    deathDate: toDateOnly(row.death_date),
    seoDescription: row.seo_description,
    categoryId: row.category_id,
    tagIds: asStringArray(row.tag_ids),
    awards: asStringArray(row.awards),
    officialSite: row.official_site,
    height: row.height,
    personalData: asStringRecord(row.personal_data),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCategory(row: CategoryRow): CategoryRecord {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    parentId: row.parent_id,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapTag(row: TagRow): TagRecord {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapGenre(row: GenreRow): GenreRecord {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function pgErrorCode(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err) {
    return String((err as { code: unknown }).code);
  }
  return undefined;
}

function translatePgError(err: unknown): never {
  if (pgErrorCode(err) === "23505") throw new Error("DUPLICATE_SLUG");
  if (pgErrorCode(err) === "23503") throw new Error("CATEGORY_NOT_FOUND");
  throw err;
}

export function createPostgresTaxonomyRepository(pool: Pool): TaxonomyRepository {
  return {
    async getUserRoles(userId) {
      const res = await pool.query<{ slug: string }>(
        `SELECT r.slug FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1`,
        [userId],
      );
      return res.rows.map((r) => r.slug);
    },

    async insertAuditEvent(input) {
      await pool.query(
        `INSERT INTO audit_events (actor_user_id, actor_role, action, target_type, target_id, correlation_id, outcome, metadata_redacted)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
        [
          input.actorUserId,
          input.actorRole,
          input.action,
          input.targetType,
          input.targetId,
          input.correlationId,
          input.outcome,
          JSON.stringify(input.metadataRedacted),
        ],
      );
    },

    async listPersons(query) {
      const clauses: string[] = [];
      const values: unknown[] = [];
      const add = (clause: string, value: unknown) => {
        values.push(value);
        clauses.push(clause.replaceAll("$?", `$${values.length}`));
      };
      if (query.q) {
        add(
          "(name ILIKE $? OR COALESCE(known_as,'') ILIKE $? OR COALESCE(excerpt,'') ILIKE $? OR slug ILIKE $?)",
          `%${query.q}%`,
        );
      }
      if (query.status) add("status = $?", query.status);
      if (query.categoryId) add("category_id = $?", query.categoryId);
      if (query.tagId) add("tag_ids @> $?::jsonb", JSON.stringify([query.tagId]));
      const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
      const sortMap: Record<string, string> = {
        name: "name",
        createdAt: "created_at",
        updatedAt: "updated_at",
        status: "status",
      };
      const orderCol = sortMap[query.sort] ?? "name";
      const orderDir = query.order === "desc" ? "DESC" : "ASC";
      const countRes = await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM persons ${where}`,
        values,
      );
      const listValues = [...values, query.limit, (query.page - 1) * query.limit];
      const res = await pool.query<PersonRow>(
        `SELECT ${PERSON_COLUMNS} FROM persons ${where} ORDER BY ${orderCol} ${orderDir}, id ASC LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
        listValues,
      );
      return { items: res.rows.map(mapPerson), total: Number(countRes.rows[0]?.count ?? 0) };
    },

    async getPersonById(id) {
      const res = await pool.query<PersonRow>(`SELECT ${PERSON_COLUMNS} FROM persons WHERE id = $1 LIMIT 1`, [id]);
      return res.rows[0] ? mapPerson(res.rows[0]) : null;
    },

    async createPerson(input) {
      try {
        const res = await pool.query<PersonRow>(
          `INSERT INTO persons (name, slug, author, status, excerpt, biography, thumbnail_url, known_as, place_of_birth, birth_date, death_date, seo_description, category_id, tag_ids, awards, official_site, height, personal_data)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15::jsonb,$16,$17,$18::jsonb)
           RETURNING ${PERSON_COLUMNS}`,
          [
            input.name,
            input.slug,
            input.author ?? null,
            input.status ?? "draft",
            input.excerpt ?? null,
            input.biography ?? null,
            input.thumbnailUrl ?? null,
            input.knownAs ?? null,
            input.placeOfBirth ?? null,
            input.birthDate ?? null,
            input.deathDate ?? null,
            input.seoDescription ?? null,
            input.categoryId ?? null,
            JSON.stringify(input.tagIds ?? []),
            JSON.stringify(input.awards ?? []),
            input.officialSite ?? null,
            input.height ?? null,
            JSON.stringify(input.personalData ?? {}),
          ],
        );
        return mapPerson(res.rows[0]!);
      } catch (err) {
        translatePgError(err);
      }
    },

    async updatePerson(id, input) {
      const existing = await this.getPersonById(id);
      if (!existing) return null;
      const merged = {
        ...existing,
        name: input.name ?? existing.name,
        slug: input.slug ?? existing.slug,
        author: input.author === undefined ? existing.author : input.author,
        status: input.status ?? existing.status,
        excerpt: input.excerpt === undefined ? existing.excerpt : input.excerpt,
        biography: input.biography === undefined ? existing.biography : input.biography,
        thumbnailUrl: input.thumbnailUrl === undefined ? existing.thumbnailUrl : input.thumbnailUrl,
        knownAs: input.knownAs === undefined ? existing.knownAs : input.knownAs,
        placeOfBirth: input.placeOfBirth === undefined ? existing.placeOfBirth : input.placeOfBirth,
        birthDate: input.birthDate === undefined ? existing.birthDate : input.birthDate,
        deathDate: input.deathDate === undefined ? existing.deathDate : input.deathDate,
        seoDescription: input.seoDescription === undefined ? existing.seoDescription : input.seoDescription,
        categoryId: input.categoryId === undefined ? existing.categoryId : input.categoryId,
        tagIds: input.tagIds ?? existing.tagIds,
        awards: input.awards ?? existing.awards,
        officialSite: input.officialSite === undefined ? existing.officialSite : input.officialSite,
        height: input.height === undefined ? existing.height : input.height,
        personalData: input.personalData ?? existing.personalData,
      };
      try {
        const res = await pool.query<PersonRow>(
          `UPDATE persons SET
             name = $2, slug = $3, author = $4, status = $5, excerpt = $6, biography = $7,
             thumbnail_url = $8, known_as = $9, place_of_birth = $10, birth_date = $11,
             death_date = $12, seo_description = $13, category_id = $14, tag_ids = $15::jsonb,
             awards = $16::jsonb, official_site = $17, height = $18, personal_data = $19::jsonb,
             updated_at = now()
           WHERE id = $1
           RETURNING ${PERSON_COLUMNS}`,
          [
            id,
            merged.name,
            merged.slug,
            merged.author ?? null,
            merged.status,
            merged.excerpt ?? null,
            merged.biography ?? null,
            merged.thumbnailUrl ?? null,
            merged.knownAs ?? null,
            merged.placeOfBirth ?? null,
            merged.birthDate ?? null,
            merged.deathDate ?? null,
            merged.seoDescription ?? null,
            merged.categoryId ?? null,
            JSON.stringify(merged.tagIds ?? []),
            JSON.stringify(merged.awards ?? []),
            merged.officialSite ?? null,
            merged.height ?? null,
            JSON.stringify(merged.personalData ?? {}),
          ],
        );
        return res.rows[0] ? mapPerson(res.rows[0]) : null;
      } catch (err) {
        translatePgError(err);
      }
    },

    async deletePerson(id) {
      const res = await pool.query(`DELETE FROM persons WHERE id = $1`, [id]);
      return (res.rowCount ?? 0) > 0;
    },

    async listCategories(query) {
      const values: unknown[] = [];
      let where = "";
      if (query.q) {
        values.push(`%${query.q}%`);
        where = `WHERE name ILIKE $1 OR slug ILIKE $1 OR COALESCE(description,'') ILIKE $1`;
      }
      const res = await pool.query<CategoryRow>(
        `SELECT id, name, slug, parent_id, description, created_at, updated_at FROM categories ${where} ORDER BY name ASC, id ASC`,
        values,
      );
      return res.rows.map(mapCategory);
    },

    async getCategoryById(id) {
      const res = await pool.query<CategoryRow>(
        `SELECT id, name, slug, parent_id, description, created_at, updated_at FROM categories WHERE id = $1 LIMIT 1`,
        [id],
      );
      return res.rows[0] ? mapCategory(res.rows[0]) : null;
    },

    async createCategory(input) {
      try {
        const res = await pool.query<CategoryRow>(
          `INSERT INTO categories (name, slug, parent_id, description) VALUES ($1,$2,$3,$4)
           RETURNING id, name, slug, parent_id, description, created_at, updated_at`,
          [input.name, input.slug, input.parentId ?? null, input.description ?? null],
        );
        return mapCategory(res.rows[0]!);
      } catch (err) {
        translatePgError(err);
      }
    },

    async updateCategory(id, input) {
      const existing = await this.getCategoryById(id);
      if (!existing) return null;
      const merged = {
        ...existing,
        name: input.name ?? existing.name,
        slug: input.slug ?? existing.slug,
        parentId: input.parentId === undefined ? existing.parentId : input.parentId,
        description: input.description === undefined ? existing.description : input.description,
      };
      try {
        const res = await pool.query<CategoryRow>(
          `UPDATE categories SET name = $2, slug = $3, parent_id = $4, description = $5, updated_at = now()
           WHERE id = $1
           RETURNING id, name, slug, parent_id, description, created_at, updated_at`,
          [id, merged.name, merged.slug, merged.parentId ?? null, merged.description ?? null],
        );
        return res.rows[0] ? mapCategory(res.rows[0]) : null;
      } catch (err) {
        translatePgError(err);
      }
    },

    async deleteCategory(id) {
      const res = await pool.query(`DELETE FROM categories WHERE id = $1`, [id]);
      return (res.rowCount ?? 0) > 0;
    },

    async listTags(query) {
      const values: unknown[] = [];
      let where = "";
      if (query.q) {
        values.push(`%${query.q}%`);
        where = `WHERE name ILIKE $1 OR slug ILIKE $1`;
      }
      const res = await pool.query<TagRow>(
        `SELECT id, name, slug, created_at, updated_at FROM tags ${where} ORDER BY name ASC, id ASC`,
        values,
      );
      return res.rows.map(mapTag);
    },

    async getTagById(id) {
      const res = await pool.query<TagRow>(
        `SELECT id, name, slug, created_at, updated_at FROM tags WHERE id = $1 LIMIT 1`,
        [id],
      );
      return res.rows[0] ? mapTag(res.rows[0]) : null;
    },

    async createTag(input) {
      try {
        const res = await pool.query<TagRow>(
          `INSERT INTO tags (name, slug) VALUES ($1,$2)
           RETURNING id, name, slug, created_at, updated_at`,
          [input.name, input.slug],
        );
        return mapTag(res.rows[0]!);
      } catch (err) {
        translatePgError(err);
      }
    },

    async updateTag(id, input) {
      const existing = await this.getTagById(id);
      if (!existing) return null;
      const merged = {
        ...existing,
        name: input.name ?? existing.name,
        slug: input.slug ?? existing.slug,
      };
      try {
        const res = await pool.query<TagRow>(
          `UPDATE tags SET name = $2, slug = $3, updated_at = now() WHERE id = $1
           RETURNING id, name, slug, created_at, updated_at`,
          [id, merged.name, merged.slug],
        );
        return res.rows[0] ? mapTag(res.rows[0]) : null;
      } catch (err) {
        translatePgError(err);
      }
    },

    async deleteTag(id) {
      const res = await pool.query(`DELETE FROM tags WHERE id = $1`, [id]);
      return (res.rowCount ?? 0) > 0;
    },

    async listGenres(query) {
      const values: unknown[] = [];
      let where = "";
      if (query.q) {
        values.push(`%${query.q}%`);
        where = `WHERE name ILIKE $1 OR slug ILIKE $1`;
      }
      const res = await pool.query<GenreRow>(
        `SELECT id, name, slug, description, created_at, updated_at FROM genres ${where} ORDER BY name ASC, id ASC`,
        values,
      );
      return res.rows.map(mapGenre);
    },

    async getGenreById(id) {
      const res = await pool.query<GenreRow>(
        `SELECT id, name, slug, description, created_at, updated_at FROM genres WHERE id = $1 LIMIT 1`,
        [id],
      );
      return res.rows[0] ? mapGenre(res.rows[0]) : null;
    },

    async createGenre(input) {
      try {
        const res = await pool.query<GenreRow>(
          `INSERT INTO genres (name, slug, description) VALUES ($1,$2,$3)
           RETURNING id, name, slug, description, created_at, updated_at`,
          [input.name, input.slug, input.description ?? null],
        );
        return mapGenre(res.rows[0]!);
      } catch (err) {
        translatePgError(err);
      }
    },

    async updateGenre(id, input) {
      const existing = await this.getGenreById(id);
      if (!existing) return null;
      const merged = {
        ...existing,
        name: input.name ?? existing.name,
        slug: input.slug ?? existing.slug,
        description: input.description === undefined ? existing.description : input.description,
      };
      try {
        const res = await pool.query<GenreRow>(
          `UPDATE genres SET name = $2, slug = $3, description = $4, updated_at = now() WHERE id = $1
           RETURNING id, name, slug, description, created_at, updated_at`,
          [id, merged.name, merged.slug, merged.description],
        );
        return res.rows[0] ? mapGenre(res.rows[0]) : null;
      } catch (err) {
        translatePgError(err);
      }
    },

    async deleteGenre(id) {
      const res = await pool.query(`DELETE FROM genres WHERE id = $1`, [id]);
      return (res.rowCount ?? 0) > 0;
    },

    async listAssignedGenreNames() {
      // Distinct genre names assigned on titles (titles.genres jsonb array).
      // CR-037: assignment is by name; management rows are the source of truth
      // for which names may be assigned. Names stored on titles but not yet
      // managed still surface here so usage counts stay honest.
      const res = await pool.query<{ genre: string }>(
        `SELECT DISTINCT TRIM(both FROM elem) AS genre
         FROM titles, LATERAL jsonb_array_elements_text(genres) AS elem
         WHERE genres IS NOT NULL AND jsonb_typeof(genres) = 'array' AND TRIM(both FROM elem) <> ''`,
      );
      return res.rows.map((r) => r.genre);
    },
  };
}
