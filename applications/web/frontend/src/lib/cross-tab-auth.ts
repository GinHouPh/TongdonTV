export const CROSS_TAB_SIGNOUT_KEY = "tongdontv:consumer:signout";
const CROSS_TAB_CHANNEL_NAME = "tongdontv-consumer-auth";

export function broadcastSignOut(): void {
  if (typeof window === "undefined") return;
  const payload = JSON.stringify({ event: "signout", ts: Date.now() });
  try {
    window.localStorage.setItem(CROSS_TAB_SIGNOUT_KEY, payload);
  } catch {
    // Storage quota or private browsing restriction; fallback to BroadcastChannel below
  }
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const ch = new BroadcastChannel(CROSS_TAB_CHANNEL_NAME);
      ch.postMessage(payload);
      ch.close();
    } catch {
      // Ignore BroadcastChannel restriction errors
    }
  }
}

export function subscribeCrossTabSignOut(onSignOut: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  function handleStorage(event: StorageEvent) {
    if (event.key === CROSS_TAB_SIGNOUT_KEY && event.newValue) {
      onSignOut();
    }
  }

  window.addEventListener("storage", handleStorage);

  let channel: BroadcastChannel | null = null;
  function handleMessage(msg: MessageEvent<unknown>) {
    if (typeof msg.data === "string" && msg.data.includes('"signout"')) {
      onSignOut();
    }
  }

  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(CROSS_TAB_CHANNEL_NAME);
      channel.addEventListener("message", handleMessage);
    } catch {
      channel = null;
    }
  }

  return () => {
    window.removeEventListener("storage", handleStorage);
    if (channel) {
      channel.removeEventListener("message", handleMessage);
      channel.close();
    }
  };
}
