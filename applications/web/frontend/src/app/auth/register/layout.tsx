import type { JSX, ReactNode } from "react";
import { buildPrivateNoIndexMetadata } from "@/lib/seo";

export const metadata = buildPrivateNoIndexMetadata("Create Account");

export default function RegisterLayout({ children }: { children: ReactNode }): JSX.Element {
  return <>{children}</>;
}
