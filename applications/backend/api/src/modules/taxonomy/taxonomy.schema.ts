import { z } from "zod";

const SlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers and hyphens");

const OptionalSlugSchema = z
  .string()
  .trim()
  .max(160)
  .regex(/^[a-z0-9]*(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers and hyphens")
  .optional();

const DateOnlySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
  .nullable()
  .optional();

export const PersonStatusSchema = z.enum(["draft", "published"]);

export const PersonWriteSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    slug: OptionalSlugSchema,
    author: z.string().trim().max(160).nullable().optional(),
    status: PersonStatusSchema.default("draft"),
    excerpt: z.string().max(2000).nullable().optional(),
    biography: z.string().max(50000).nullable().optional(),
    thumbnailUrl: z.string().trim().max(2048).nullable().optional(),
    knownAs: z.string().trim().max(200).nullable().optional(),
    placeOfBirth: z.string().trim().max(200).nullable().optional(),
    birthDate: DateOnlySchema,
    deathDate: DateOnlySchema,
    seoDescription: z.string().max(1000).nullable().optional(),
    categoryId: z.string().uuid().nullable().optional(),
    tagIds: z.array(z.string().uuid()).max(100).optional(),
    awards: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
    officialSite: z.string().trim().max(2048).nullable().optional(),
    height: z.string().trim().max(64).nullable().optional(),
    personalData: z.record(z.string(), z.string().max(500)).optional(),
  })
  .strict();

// Partial update: status must not inherit the create-time `default("draft")`,
// otherwise PATCHes that omit status would silently unpublish a person.
export const PersonUpdateSchema = PersonWriteSchema.extend({
  status: PersonStatusSchema.optional(),
})
  .partial()
  .strict();

export const CategoryWriteSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    slug: OptionalSlugSchema,
    parentId: z.string().uuid().nullable().optional(),
    description: z.string().max(5000).nullable().optional(),
  })
  .strict();

export const CategoryUpdateSchema = CategoryWriteSchema.partial().strict();

export const TagWriteSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    slug: OptionalSlugSchema,
  })
  .strict();

export const TagUpdateSchema = TagWriteSchema.partial().strict();

// CR-037: Genres are managed items (created from the library menus), mirroring
// Tags; titles only *assign* existing genre names (validated on title write).
export const GenreWriteSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    slug: OptionalSlugSchema,
    description: z.string().max(5000).nullable().optional(),
  })
  .strict();

export const GenreUpdateSchema = GenreWriteSchema.partial().strict();

export const TaxonomyListQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const PersonListQuerySchema = TaxonomyListQuerySchema.extend({
  status: PersonStatusSchema.optional(),
  categoryId: z.string().uuid().optional(),
  tagId: z.string().uuid().optional(),
  sort: z.enum(["name", "createdAt", "updatedAt", "status"]).default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
});

export const BulkDeleteSchema = z
  .object({
    ids: z.array(z.string().uuid()).min(1).max(500),
  })
  .strict();

export const UuidParamSchema = z.object({
  id: z.string().uuid(),
});

export type PersonWriteInput = z.infer<typeof PersonWriteSchema>;
export type PersonUpdateInput = z.infer<typeof PersonUpdateSchema>;
export type CategoryWriteInput = z.infer<typeof CategoryWriteSchema>;
export type CategoryUpdateInput = z.infer<typeof CategoryUpdateSchema>;
export type TagWriteInput = z.infer<typeof TagWriteSchema>;
export type TagUpdateInput = z.infer<typeof TagUpdateSchema>;
export type GenreWriteInput = z.infer<typeof GenreWriteSchema>;
export type GenreUpdateInput = z.infer<typeof GenreUpdateSchema>;
export type PersonListQuery = z.infer<typeof PersonListQuerySchema>;
export type TaxonomyListQuery = z.infer<typeof TaxonomyListQuerySchema>;
export type PersonStatus = z.infer<typeof PersonStatusSchema>;
export { SlugSchema };
