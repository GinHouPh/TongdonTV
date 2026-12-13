const SECRET_KEY_PATTERN = /(secret|key|token|password|webhook|signing|credential)/i;

export const MASKED_SECRET = "••••";

export function maskSecretValue(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return MASKED_SECRET;
  }
  return MASKED_SECRET;
}

export function maskProviderConfig(config: Record<string, unknown>): Record<string, unknown> {
  const masked: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(config)) {
    if (SECRET_KEY_PATTERN.test(key)) {
      masked[key] = maskSecretValue(value);
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      masked[key] = maskProviderConfig(value as Record<string, unknown>);
    } else {
      masked[key] = value;
    }
  }
  return masked;
}

export interface ProviderCardSeed {
  id: string;
  label: string;
  category: "streaming" | "storage" | "billing";
  adapterKey: string;
  health: "healthy" | "sandbox";
  isActive: boolean;
  config: Record<string, unknown>;
}

export const INITIAL_PROVIDER_CARDS: ProviderCardSeed[] = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    label: "Streaming Origin (MediaMTX / HLS-DASH)",
    category: "streaming",
    adapterKey: "mediamtx",
    health: "healthy",
    isActive: true,
    config: {
      baseUrl: "http://localhost:8888",
      protocol: "hls",
      signingSecret: MASKED_SECRET,
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    label: "Object Storage (MinIO / S3)",
    category: "storage",
    adapterKey: "minio_s3",
    health: "healthy",
    isActive: true,
    config: {
      endpoint: "http://localhost:9000",
      bucket: "tongdontv-media",
      accessKey: MASKED_SECRET,
      secretKey: MASKED_SECRET,
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000103",
    label: "Payment Gateway (Stripe Sandbox)",
    category: "billing",
    adapterKey: "stripe",
    health: "sandbox",
    isActive: true,
    config: {
      mode: "sandbox",
      apiKey: MASKED_SECRET,
      webhookSecret: MASKED_SECRET,
    },
  },
];
