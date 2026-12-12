/**
 * Validated runtime configuration for the Admin Console shell.
 * The local backend URL is fixed for M0; environment-driven deployment
 * configuration arrives with the staging deployment task.
 */
export interface AdminWebConfig {
  apiBaseUrl: string;
  readinessTimeoutMs: number;
  readinessPollMs: number;
}

export const adminWebConfig: AdminWebConfig = {
  apiBaseUrl: "http://127.0.0.1:4000",
  readinessTimeoutMs: 3000,
  readinessPollMs: 10_000,
};
