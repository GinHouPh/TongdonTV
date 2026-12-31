"use client";

import type { JSX } from "react";
import { DesktopLoginView } from "@/components/desktop-login";

export default function RegisterPage(): JSX.Element {
  return <DesktopLoginView initialMode="register" enableRemoteMedia={!process.env.VITEST} />;
}
