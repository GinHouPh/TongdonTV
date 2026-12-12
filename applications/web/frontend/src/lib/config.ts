/**
 * Validated runtime configuration for the Consumer Web shell.
 * The local backend URL is fixed for M0; environment-driven deployment
 * configuration arrives with the staging deployment task.
 */
export interface ConsumerWebConfig {
  apiBaseUrl: string;
  readinessTimeoutMs: number;
  readinessPollMs: number;
}

export const consumerWebConfig: ConsumerWebConfig = {
  apiBaseUrl: "http://127.0.0.1:4000",
  readinessTimeoutMs: 3000,
  readinessPollMs: 15_000,
};
