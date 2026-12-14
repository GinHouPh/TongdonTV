export interface PlaybackCapabilityProbe {
  canPlayType?: (mimeType: string) => string;
  MediaSource?: { isTypeSupported?: (mimeType: string) => boolean };
  hasRequestMediaKeySystemAccess?: boolean;
}

export interface PlaybackCapabilities {
  probeAvailable: boolean;
  hlsNative: boolean;
  mseSupported: boolean;
  emeSupported: boolean;
  preferredProtocol: "hls" | "dash";
  unsupportedReason: string | null;
}

export function sanitizePlaybackErrorMessage(raw: string): string {
  return raw.replace(/(https?:\/\/[^\s?#]+)\?[^\s#]+/gi, "$1?[REDACTED]");
}

export function detectPlaybackCapabilities(
  customProbe?: PlaybackCapabilityProbe,
): PlaybackCapabilities {
  const canPlay =
    customProbe?.canPlayType ??
    (typeof document !== "undefined"
      ? (mime: string) => {
          const video = document.createElement("video");
          return typeof video.canPlayType === "function" ? video.canPlayType(mime) : "";
        }
      : () => "");

  const mseObj =
    customProbe !== undefined
      ? customProbe.MediaSource
      : typeof globalThis.MediaSource !== "undefined"
        ? globalThis.MediaSource
        : undefined;

  const emeSupported =
    customProbe?.hasRequestMediaKeySystemAccess ??
    (typeof navigator !== "undefined" &&
      typeof navigator.requestMediaKeySystemAccess === "function");

  const hlsType = canPlay("application/vnd.apple.mpegurl");
  const mp4Type = canPlay('video/mp4; codecs="avc1.42E01E"');
  const hlsNative = hlsType === "maybe" || hlsType === "probably";
  const mp4Direct = mp4Type === "maybe" || mp4Type === "probably";

  const mseSupported = Boolean(
    mseObj &&
      typeof mseObj.isTypeSupported === "function" &&
      (mseObj.isTypeSupported('video/mp4; codecs="avc1.42E01E"') ||
        mseObj.isTypeSupported('video/webm; codecs="vp9"')),
  );

  const probeAvailable = Boolean(customProbe) || Boolean(mseObj) || hlsNative || mp4Direct;

  let unsupportedReason: string | null = null;
  if (probeAvailable && !hlsNative && !mseSupported && !mp4Direct) {
    unsupportedReason =
      "Your browser lacks MediaSource (MSE) or compatible HLS/MP4 video codec support for this stream.";
  }

  return {
    probeAvailable,
    hlsNative,
    mseSupported,
    emeSupported,
    preferredProtocol: "hls",
    unsupportedReason,
  };
}
