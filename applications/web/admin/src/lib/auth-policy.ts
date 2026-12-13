/**
 * Client-side visibility flag for mandatory Admin TOTP MFA UI flows (`CR-013`).
 * Disabled by default (`false`) during Admin UI iteration; set `NEXT_PUBLIC_ADMIN_MFA_REQUIRED=true`
 * alongside backend `ADMIN_MFA_REQUIRED=true` prior to `G4 Release`.
 */
export const ADMIN_MFA_REQUIRED = process.env.NEXT_PUBLIC_ADMIN_MFA_REQUIRED === "true";
