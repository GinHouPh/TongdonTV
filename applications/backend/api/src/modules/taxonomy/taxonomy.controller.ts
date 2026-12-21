import type { FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import type { AccessTokenClaims } from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import {
  BulkDeleteSchema,
  CategoryUpdateSchema,
  CategoryWriteSchema,
  GenreUpdateSchema,
  GenreWriteSchema,
  PersonListQuerySchema,
  PersonUpdateSchema,
  PersonWriteSchema,
  TagUpdateSchema,
  TagWriteSchema,
  TaxonomyListQuerySchema,
  UuidParamSchema,
} from "./taxonomy.schema.js";
import type { TaxonomyService } from "./taxonomy.service.js";

function parseWithSchema<T extends z.ZodTypeAny>(schema: T, payload: unknown): z.infer<T> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new AppError(400, "ERR_VALIDATION", "Request validation failed", {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

function extractBearerToken(request: FastifyRequest): string {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError(401, "ERR_AUTH_REQUIRED", "Missing bearer access token");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) throw new AppError(401, "ERR_AUTH_REQUIRED", "Missing bearer access token");
  return token;
}

export class TaxonomyController {
  constructor(
    private readonly getService: () => TaxonomyService,
    private readonly verifyToken: (token: string) => AccessTokenClaims,
  ) {}

  private authenticate(request: FastifyRequest): AccessTokenClaims {
    try {
      return this.verifyToken(extractBearerToken(request));
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(401, "ERR_AUTH_REQUIRED", "Invalid or expired access token");
    }
  }

  // Persons
  listPersons = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(PersonListQuerySchema, request.query ?? {});
    return reply
      .status(200)
      .send(await this.getService().listPersons({ claims, query, correlationId: request.id }));
  };

  getPerson = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    return reply
      .status(200)
      .send(await this.getService().getPerson({ claims, id, correlationId: request.id }));
  };

  createPerson = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(PersonWriteSchema, request.body);
    return reply
      .status(201)
      .send(await this.getService().createPerson({ claims, body, correlationId: request.id }));
  };

  updatePerson = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(PersonUpdateSchema, request.body);
    return reply
      .status(200)
      .send(await this.getService().updatePerson({ claims, id, body, correlationId: request.id }));
  };

  deletePerson = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    await this.getService().deletePerson({ claims, id, correlationId: request.id });
    return reply.status(204).send();
  };

  bulkDeletePersons = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(BulkDeleteSchema, request.body);
    return reply
      .status(200)
      .send(await this.getService().bulkDeletePersons({ claims, ids: body.ids, correlationId: request.id }));
  };

  // Categories
  listCategories = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(TaxonomyListQuerySchema, request.query ?? {});
    return reply
      .status(200)
      .send(await this.getService().listCategories({ claims, query, correlationId: request.id }));
  };

  getCategory = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    return reply
      .status(200)
      .send(await this.getService().getCategory({ claims, id, correlationId: request.id }));
  };

  createCategory = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(CategoryWriteSchema, request.body);
    return reply
      .status(201)
      .send(await this.getService().createCategory({ claims, body, correlationId: request.id }));
  };

  updateCategory = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(CategoryUpdateSchema, request.body);
    return reply
      .status(200)
      .send(await this.getService().updateCategory({ claims, id, body, correlationId: request.id }));
  };

  deleteCategory = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    await this.getService().deleteCategory({ claims, id, correlationId: request.id });
    return reply.status(204).send();
  };

  bulkDeleteCategories = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(BulkDeleteSchema, request.body);
    return reply
      .status(200)
      .send(await this.getService().bulkDeleteCategories({ claims, ids: body.ids, correlationId: request.id }));
  };

  // Tags
  listTags = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(TaxonomyListQuerySchema, request.query ?? {});
    return reply
      .status(200)
      .send(await this.getService().listTags({ claims, query, correlationId: request.id }));
  };

  getTag = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    return reply
      .status(200)
      .send(await this.getService().getTag({ claims, id, correlationId: request.id }));
  };

  createTag = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(TagWriteSchema, request.body);
    return reply
      .status(201)
      .send(await this.getService().createTag({ claims, body, correlationId: request.id }));
  };

  updateTag = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(TagUpdateSchema, request.body);
    return reply
      .status(200)
      .send(await this.getService().updateTag({ claims, id, body, correlationId: request.id }));
  };

  deleteTag = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    await this.getService().deleteTag({ claims, id, correlationId: request.id });
    return reply.status(204).send();
  };

  bulkDeleteTags = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(BulkDeleteSchema, request.body);
    return reply
      .status(200)
      .send(await this.getService().bulkDeleteTags({ claims, ids: body.ids, correlationId: request.id }));
  };

  // Genres (CR-037)
  listGenres = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(TaxonomyListQuerySchema, request.query ?? {});
    return reply
      .status(200)
      .send(await this.getService().listGenres({ claims, query, correlationId: request.id }));
  };

  getGenre = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    return reply
      .status(200)
      .send(await this.getService().getGenre({ claims, id, correlationId: request.id }));
  };

  createGenre = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(GenreWriteSchema, request.body);
    return reply
      .status(201)
      .send(await this.getService().createGenre({ claims, body, correlationId: request.id }));
  };

  updateGenre = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(GenreUpdateSchema, request.body);
    return reply
      .status(200)
      .send(await this.getService().updateGenre({ claims, id, body, correlationId: request.id }));
  };

  deleteGenre = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    await this.getService().deleteGenre({ claims, id, correlationId: request.id });
    return reply.status(204).send();
  };

  bulkDeleteGenres = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(BulkDeleteSchema, request.body);
    return reply
      .status(200)
      .send(await this.getService().bulkDeleteGenres({ claims, ids: body.ids, correlationId: request.id }));
  };
}
