import type { Metadata } from "next";
import type { JSX, ReactNode } from "react";
import "@tongdontv/design-tokens/css";
import "@tongdontv/react-design-system/styles.css";
import { AdminProviders } from "@/components/admin-providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "TongdonTV Admin Console",
  description: "Administration console for the TongdonTV platform.",
};

export default function RootLayout({ children }: { children: ReactNode }): JSX.Element {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AdminProviders>{children}</AdminProviders>
      </body>
    </html>
  );
}
