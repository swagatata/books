import type { Metadata, Viewport } from "next";
import { RegisterServiceWorker } from "@/components/RegisterServiceWorker";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Shelfshare",
    template: "%s · Shelfshare",
  },
  description: "Photograph your bookshelf, get a virtual library you can share and lend from.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Shelfshare",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf7f0" },
    { media: "(prefers-color-scheme: dark)", color: "#14161a" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-dvh bg-shelf-50 text-ink-900 antialiased dark:bg-ink-900 dark:text-shelf-50">
        <RegisterServiceWorker />
        <div className="mx-auto min-h-dvh w-full max-w-3xl">{children}</div>
      </body>
    </html>
  );
}
