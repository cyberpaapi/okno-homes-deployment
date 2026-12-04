import Script from "next/script";
import { connection } from "next/server";
import { heroReloadBootstrap } from "@/lib/heroReloadPosition";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import SiteFrame from '@/components/SiteFrame';
import SiteTypography from '@/components/SiteTypography/SiteTypography';
import FontPreloads from '@/components/SiteTypography/FontPreloads';
import BrandBrowserIcon from '@/components/Brand/BrandBrowserIcon';
import { readPublicContent } from '@/lib/publicContent';

export const metadata: Metadata = {
  title: "OKNO Modhomes · Homes for rare places",
  description: "Architect-designed homes and hospitality estates, made off-site and delivered with certainty.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#101810" };

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const { published } = await readPublicContent().catch(() => ({ published: {} as Record<string, string> }));
  return (
    <html lang="en" data-site-typography suppressHydrationWarning>
      <head>
        <FontPreloads />
      </head>
      <body id="top">
        <Script id="hero-v1-reload-position" strategy="beforeInteractive">{heroReloadBootstrap}</Script>
        <BrandBrowserIcon />
        <SiteTypography />
        <SiteFrame initialValues={published}>{children}</SiteFrame>
      </body>
    </html>
  );
}
