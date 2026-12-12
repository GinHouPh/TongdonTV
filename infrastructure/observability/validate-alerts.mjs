/**
 * Validates Prometheus alerting YAML rule blocks without external binary dependencies.
 */
export function validatePrometheusAlerts(yamlText) {
  const groupMatches = yamlText.match(/^\s*-\s*name:\s*\S+/gm) ?? [];
  const alertMatches = [...yamlText.matchAll(/^\s*-\s*alert:\s*([A-Z0-9_]+)/gm)].map((m) => m[1]);
  const exprMatches = yamlText.match(/^\s*expr:\s*\S+/gm) ?? [];

  if (groupMatches.length === 0) {
    throw new Error("At least one Prometheus rule group is required");
  }
  if (alertMatches.length === 0 || exprMatches.length !== alertMatches.length) {
    throw new Error(
      `Alert count (${alertMatches.length}) must match valid expr count (${exprMatches.length})`,
    );
  }

  return {
    groupCount: groupMatches.length,
    alerts: alertMatches,
  };
}
