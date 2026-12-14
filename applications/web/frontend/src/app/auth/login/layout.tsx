import type { JSX, ReactNode } from "react";
import { buildPrivateNoIndexMetadata } from "@/lib/seo";

export const metadata = buildPrivateNoIndexMetadata("Sign in");

export default function LoginLayout({ children }: { children: ReactNode }): JSX.Element {
  return <>{children}</>;
}
