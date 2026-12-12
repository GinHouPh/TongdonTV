/**
 * SPK-001 Smart TV candidate platform feasibility matrix (ADR-005 non-blocking R2 prep).
 */
export const TV_FEASIBILITY_MATRIX = [
  {
    target: "tizen",
    runtime: "Tizen Web App (HTML5 + AVPlay)",
    drm: ["PlayReady", "Widevine"],
    codeReuseBoundary: "Consumes OpenAPI DTO shapes & design tokens; separate TV UI shell",
    localToolchainAvailable: false,
    status: "native-sdk-required",
  },
  {
    target: "webos",
    runtime: "webOS TV App (HTML5 / MSE-EME)",
    drm: ["Widevine", "PlayReady"],
    codeReuseBoundary: "Shares Web spatial focus engine; isolated packaging via ares-cli",
    localToolchainAvailable: false,
    status: "native-sdk-required",
  },
  {
    target: "android_tv",
    runtime: "Kotlin / Jetpack Compose TV + Media3 ExoPlayer",
    drm: ["Widevine L1/L3"],
    codeReuseBoundary: "Shares OpenAPI JSON contract & backend playback auth; native UI",
    localToolchainAvailable: false,
    status: "native-sdk-required",
  },
  {
    target: "fire_tv",
    runtime: "Fire OS Android TV APK + Media3 / ExoPlayer",
    drm: ["Widevine", "PlayReady"],
    codeReuseBoundary: "Shares Android TV core module with Amazon Store billing/capabilities gate",
    localToolchainAvailable: false,
    status: "native-sdk-required",
  },
  {
    target: "tvos",
    runtime: "SwiftUI + AVPlayer (tvOS SDK)",
    drm: ["FairPlay Streaming"],
    codeReuseBoundary: "Requires macOS Xcode tvOS SDK + FairPlay key server module",
    localToolchainAvailable: false,
    status: "native-sdk-required",
  },
  {
    target: "roku",
    runtime: "BrightScript + SceneGraph",
    drm: ["PlayReady", "Widevine"],
    codeReuseBoundary: "Dedicated BrightScript channel consuming TongdonTV REST API",
    localToolchainAvailable: false,
    status: "native-sdk-required",
  },
  {
    target: "chromecast_google_tv",
    runtime: "Google TV target + optional Cast Receiver HTML5",
    drm: ["Widevine"],
    codeReuseBoundary: "Shares Android TV target on Google TV; CAF receiver if Cast scoped",
    localToolchainAvailable: false,
    status: "native-sdk-required",
  },
];

export function validateFeasibilityMatrix(matrix) {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    throw new Error("Feasibility matrix must not be empty");
  }
  const targets = [];
  for (const row of matrix) {
    if (!row.target || !row.runtime || !Array.isArray(row.drm) || row.drm.length === 0) {
      throw new Error(`Invalid matrix entry for target: ${String(row?.target)}`);
    }
    targets.push(row.target);
  }
  return { ok: true, targets };
}
