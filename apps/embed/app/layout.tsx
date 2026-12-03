import type { ReactNode } from "react";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Providers } from "./providers";

export const metadata = {
  title: "Roleplay Player",
  description: "Embeddable roleplay player",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <body
        className={GeistSans.className}
        style={{
          margin: 0,
          background: "#0b0d10",
          minHeight: "100vh",
          boxSizing: "border-box",
        }}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
