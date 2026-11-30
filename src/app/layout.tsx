import type { Metadata, Viewport } from "next";
import "./globals.css";
import localFont from "next/font/local";
import { cn } from "@/lib/utils";

// JetBrains Mono (OFL) covers Vietnamese. Weights 400/500/600 only, to keep the page light.
const mono = localFont({
  src: [
    { path: "./fonts/JetBrainsMono-Regular.woff2", weight: "400" },
    { path: "./fonts/JetBrainsMono-Medium.woff2", weight: "500" },
    { path: "./fonts/JetBrainsMono-SemiBold.woff2", weight: "600" },
  ],
  variable: "--font-mono-app",
  display: "swap",
});

// Matrix Sans Print (OFL, round-dot 5x7). Covers Vietnamese, but only fixed labels and page titles use it; user content stays mono.
const display = localFont({
  src: "./fonts/MatrixSansPrint-Regular.woff2",
  variable: "--font-display-app",
  display: "swap",
});

export const metadata: Metadata = {
  title: "REManagement",
  description: "Projects, files and to-dos for the team.",
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e0e1e1" },
    { media: "(prefers-color-scheme: dark)", color: "#070b1f" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={cn("font-sans", mono.variable, display.variable)}
    >
      <body className="antialiased">{children}</body>
    </html>
  );
}
