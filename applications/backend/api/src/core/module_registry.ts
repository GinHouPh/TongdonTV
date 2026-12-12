import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { FastifyInstance, FastifyPluginAsync } from "fastify";

export interface BackendModule {
  name: string;
  prefix: string;
  register: FastifyPluginAsync;
}

export interface ModuleRegistryOptions {
  modulesDir?: string | undefined;
  apiPrefix?: string | undefined;
  extraModules?: BackendModule[] | undefined;
}

function isRouterFile(filename: string): boolean {
  if (filename.endsWith(".d.ts") || filename.includes(".test.") || filename.includes(".spec.")) {
    return false;
  }
  return /\.(router\.(?:js|mjs|ts))$/.test(filename);
}

function normalizePrefix(apiPrefix: string, modulePrefix: string): string {
  const base = apiPrefix.endsWith("/") ? apiPrefix.slice(0, -1) : apiPrefix;
  const sub = modulePrefix.startsWith("/") ? modulePrefix : `/${modulePrefix}`;
  return `${base}${sub}`;
}

/**
 * Discovers domain routers under src/modules/<name>/<name>.router.{ts,js,mjs}
 * and mounts them under /api/v1 without modifying app.ts.
 */
export async function discoverAndRegisterModules(
  app: FastifyInstance,
  options: ModuleRegistryOptions = {},
): Promise<string[]> {
  const apiPrefix = options.apiPrefix ?? "/api/v1";
  const modulesDir = options.modulesDir ?? path.resolve(import.meta.dirname, "../modules");
  const registered: string[] = [];

  if (options.extraModules) {
    for (const mod of options.extraModules) {
      await app.register(mod.register, { prefix: normalizePrefix(apiPrefix, mod.prefix) });
      registered.push(mod.name);
    }
  }

  if (!fs.existsSync(modulesDir)) {
    return registered;
  }

  const entries = fs
    .readdirSync(modulesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const dirPath = path.join(modulesDir, entry.name);
    const candidates = fs
      .readdirSync(dirPath)
      .filter(isRouterFile)
      .sort((a, b) => a.localeCompare(b));

    for (const file of candidates) {
      const fullPath = path.join(dirPath, file);
      const imported = (await import(pathToFileURL(fullPath).href)) as {
        default?: FastifyPluginAsync;
        register?: FastifyPluginAsync;
        prefix?: string;
      };
      const plugin = imported.default ?? imported.register;
      if (typeof plugin !== "function") {
        continue;
      }
      const prefix = imported.prefix ?? `/${entry.name}`;
      await app.register(plugin, { prefix: normalizePrefix(apiPrefix, prefix) });
      registered.push(entry.name);
    }
  }

  return registered;
}
