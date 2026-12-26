import type { Metadata, Viewport } from "next";
import { Fraunces, Kaushan_Script, Plus_Jakarta_Sans } from "next/font/google";
import { AppShell } from "@/components/layout/app-shell";
import { LaunchSplash } from "@/components/brand/launch-splash";
import { InstallAppPrompt } from "@/components/pwa/install-app-prompt";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { SwRegister } from "@/components/pwa/sw-register";
import { Toaster } from "@/components/ui/sonner";
import { CARTO_STYLE_URL } from "@/lib/map-style";
import { Analytics } from "@vercel/analytics/next"
import "./globals.css";

const bodyFont = Plus_Jakarta_Sans({
  variable: "--font-body-src",
  subsets: ["latin"],
  display: "swap",
});

const displayFont = Fraunces({
  variable: "--font-display-src",
  subsets: ["latin"],
  display: "swap",
});

const scriptFont = Kaushan_Script({
  variable: "--font-script-src",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://letitout.site",
  ),
  title: {
    default: "LetItOut — Every place has a story.",
    template: "%s · LetItOut",
  },
  description:
    "LetItOut is an anonymous, location-based storytelling platform for people across the Philippines. Discover stories on the map, share yours, and feel connected.",
  applicationName: "LetItOut",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
    shortcut: "/icons/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    title: "LetItOut",
    statusBarStyle: "black-translucent",
  },
  keywords: [
    "LetItOut",
    "Filipino stories",
    "anonymous storytelling",
    "Philippines",
    "Philippine map",
  ],
  openGraph: {
    title: "LetItOut — Every place has a story.",
    description:
      "Discover anonymous stories from across the Philippines on an interactive map.",
    siteName: "LetItOut",
    locale: "en_PH",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "LetItOut — Every place has a story.",
    description:
      "Discover anonymous stories from across the Philippines on an interactive map.",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0d",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${bodyFont.variable} ${displayFont.variable} ${scriptFont.variable} dark h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://basemaps.cartocdn.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://tiles.basemaps.cartocdn.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://tiles.basemaps.cartocdn.com" />
        <link rel="preload" href={CARTO_STYLE_URL} as="fetch" crossOrigin="anonymous" />
      </head>
      <body className="min-h-dvh bg-background font-sans text-foreground">
        <LaunchSplash />
        <SwRegister />
        <OfflineBanner />
        <InstallAppPrompt />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-gold focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink"
        >
          Skip to content
        </a>
        <AppShell>
          <div id="main">{children}</div>
        </AppShell>
        <Toaster position="top-center" />
        <Analytics/>
      </body>
    </html>
  );
}
