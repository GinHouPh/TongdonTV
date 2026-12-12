#!/usr/bin/env node
/**
 * S-000 walking skeleton demo.
 * Checks the Fastify API readiness and both web shells.
 * Start the stack first: docker compose up -d, then `pnpm -r --parallel dev`.
 * Exit code 0 means every hop answered.
 */
const flags = new Map(
  process.argv
    .slice(2)
    .filter((arg) => arg.startsWith("--") && arg.includes("="))
    .map((arg) => {
      const index = arg.indexOf("=");
      return [arg.slice(2, index), arg.slice(index + 1)];
    }),
);

const targets = [
  {
    name: "Fastify API",
    url: flags.get("api") ?? "http://127.0.0.1:4000/health/ready",
  },
  { name: "Consumer Web", url: flags.get("web") ?? "http://127.0.0.1:3000/" },
  { name: "Admin Console", url: flags.get("admin") ?? "http://127.0.0.1:3001/" },
];

const timeoutMs = 5000;
let failed = 0;

for (const target of targets) {
  try {
    const response = await fetch(target.url, { signal: AbortSignal.timeout(timeoutMs) });
    const ok = response.status === 200;
    if (!ok) failed += 1;
    process.stdout.write(`${ok ? "PASS" : "FAIL"} ${target.name} ${target.url} -> ${response.status}\n`);
  } catch (error) {
    failed += 1;
    process.stdout.write(`FAIL ${target.name} ${target.url} -> ${error.name}\n`);
  }
}

if (failed > 0) {
  process.stdout.write(`S-000 demo failed: ${failed} target(s) unreachable\n`);
  process.exit(1);
}

process.stdout.write("S-000 demo passed\n");
