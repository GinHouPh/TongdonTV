export type DevicePlatform =
  | "web"
  | "android"
  | "ios"
  | "windows"
  | "macos"
  | "linux"
  | "tizen"
  | "webos"
  | "android_tv"
  | "fire_tv"
  | "tvos"
  | "roku";

export type TitleType = "movie" | "series" | "season" | "episode" | "short" | "trailer";

export interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    correlationId: string;
    details?: Record<string, unknown>;
  };
}

export interface PaginationDto {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationDto;
}

export interface UserDto {
  id: string;
  email: string;
  status: "pending" | "active" | "suspended" | "deleted" | string;
}

export interface AuthTokensDto {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthTokensResponse {
  user: UserDto;
  tokens: AuthTokensDto;
}

export interface LoginResponse {
  user?: UserDto;
  mfaRequired: boolean;
  mfaChallengeToken?: string;
  tokens?: AuthTokensDto;
}

export interface ProfileDto {
  id: string;
  displayName: string;
  maturityRating: string;
  isKids: boolean;
  preferredLocale: string;
}

export interface ProfileWriteDto {
  displayName: string;
  maturityRating: string;
  isKids: boolean;
  preferredLocale: string;
}

export interface DeviceDto {
  id: string;
  fingerprint: string;
  platform: DevicePlatform;
  displayName: string | null;
  lastSeenAt: string;
}

export interface DeviceRegistrationDto {
  fingerprint: string;
  platform: DevicePlatform;
  displayName?: string;
}

export interface TitleSummaryDto {
  id: string;
  slug: string;
  type: TitleType;
  title: string;
  synopsis?: string | null;
  maturityRating: string;
}

export interface TitleDetailDto extends TitleSummaryDto {
  editorialStatus?: string;
  publishAt?: string | null;
  version?: number;
  territoryAvailable?: boolean;
  assets?: Array<Record<string, unknown>>;
}

export interface CollectionRailDto {
  id: string;
  title: string;
  items: TitleSummaryDto[];
}

export interface HomeExperienceDto {
  hero: Record<string, unknown> | null;
  rails: CollectionRailDto[];
}

export interface ContinueWatchingItemDto {
  title: TitleSummaryDto;
  positionSeconds: number;
  durationSeconds: number;
  updatedAt?: string;
}

export interface SubtitleTrackDto {
  language: string;
  label: string;
  url: string;
}

export interface PlaybackAuthorizationDto {
  sessionId: string;
  protocol: "hls" | "dash";
  streamUrl: string;
  expiresAt: string;
  heartbeatIntervalSec: 30;
  captions: SubtitleTrackDto[];
}

export interface PlanDto {
  id: string;
  code: string;
  name: string;
  billingInterval: "monthly" | "annual" | "one_time";
  priceMinor: number;
  currency: string;
  maxConcurrentStreams: number;
  maxDevices: number;
  trialDays?: number;
}

export interface CheckoutResponseDto {
  checkoutSessionId: string;
  redirectUrl: string;
  provider: string;
}

export interface SubscriptionDto {
  id: string;
  planId: string;
  status: "trialing" | "active" | "past_due" | "grace" | "canceled" | "expired";
  currentPeriodStart: string;
  currentPeriodEnd: string;
  provider: string;
}

export interface EntitlementDto {
  id: string;
  scopeType: "plan" | "title_tvod" | "live_ppv";
  scopeId: string;
  sourceType: "subscription" | "purchase" | "admin_grant";
  status: "active" | "expired" | "revoked";
  validFrom: string;
  validUntil?: string | null;
}

export interface AdminUserSummaryDto {
  id: string;
  email: string;
  status: string;
  createdAt?: string;
}

export interface RolePermissionDto {
  resource: string;
  action: string;
  scope: "own" | "all";
}

export interface RoleDto {
  id: string;
  slug: string;
  description?: string | null;
  permissions: RolePermissionDto[];
}

export interface AuditEventDto {
  id: string;
  actorUserId?: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  correlationId: string;
  outcome: string;
  metadataRedacted?: Record<string, unknown>;
  createdAt: string;
}

export interface RefundDto {
  id: string;
  paymentTransactionId: string;
  amountMinor: number;
  reason: string;
  status: string;
}

export interface ProviderConfigDto {
  id: string;
  adapterKey: string;
  config: Record<string, unknown>;
  isActive: boolean;
}

export interface TitleSummaryCountsDto {
  total: number;
  byStatus: Record<string, number>;
}

export interface TerritoryRightDto {
  id: string;
  titleId: string;
  countryCode: string;
  accessType: string;
  validFrom: string;
  validUntil?: string | null;
  isAllowed: boolean;
}

export interface MediaJobDto {
  id: string;
  assetId: string;
  titleId: string;
  titleName?: string | null;
  kind: string;
  storageKey: string;
  status: string;
  attempts: number;
  errorSummary?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
}

export interface AdminUserDetailDto {
  user: AdminUserSummaryDto;
  profiles: ProfileDto[];
  devices: DeviceDto[];
}

export interface PaymentTransactionDto {
  id: string;
  subscriptionId?: string | null;
  provider: string;
  amountMinor: number;
  currency: string;
  status: string;
  createdAt: string;
}

export interface AdminUserBillingDto {
  subscriptions: SubscriptionDto[];
  entitlements: EntitlementDto[];
  transactions: PaymentTransactionDto[];
  refunds: RefundDto[];
}

export interface CommerceSummaryDto {
  activeSubscriptions: number;
  totalTransactions: number;
  totalRefunds: number;
}
