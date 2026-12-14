import type { Metadata } from "next";
import type { JSX, ReactNode } from "react";
import "@tongdontv/design-tokens/css";
import "@tongdontv/react-design-system/styles.css";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_WEB_ORIGIN ?? "http://127.0.0.1:3000"),
  title: {
    default: "TongdonTV",
    template: "%s | TongdonTV",
  },
  description: "Films and series on every screen.",
  openGraph: {
    title: "TongdonTV",
    description: "Films and series on every screen.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: ReactNode }): JSX.Element {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
