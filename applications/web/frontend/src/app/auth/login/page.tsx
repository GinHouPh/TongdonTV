"use client";

import type { JSX } from "react";
import { DesktopLoginView } from "@/components/desktop-login";

export default function LoginPage(): JSX.Element {
  return <DesktopLoginView initialMode="signIn" enableRemoteMedia={!process.env.VITEST} />;
}
