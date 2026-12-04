"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useSiteContent } from "@/lib/useSiteContent";
import styles from "./PageBackground.module.css";

export type PageBackgroundName = "forest" | "paper";
const BackgroundContext = createContext<PageBackgroundName>("forest");

export function backgroundPage(pathname: string): string | null {
  if (pathname.startsWith("/admin") || /\/configure(?:\/|$)/.test(pathname)) return null;
  if (pathname === "/" || /^\/hero-v[12]$/.test(pathname)) return "home";
  if (pathname.startsWith("/models/signature")) return "models.signature";
  if (pathname.startsWith("/models/bespoke")) return "models.bespoke";
  const page = pathname.split("/")[1];
  return ["projects", "models", "hospitality", "process", "sustainability", "about", "testimonials", "enquiry"].includes(page) ? page : null;
}

export function resolvePageBackground(value: string): PageBackgroundName {
  // Old Hospitality publications keep their ID and now use the requested paper.
  return value === "paper" || value === "pearl" ? "paper" : "forest";
}

export function PageBackground({ page, initialValues = {}, children }: { page: string | null; initialValues?: Record<string, string>; children: ReactNode }) {
  const key = `${page ?? "unused"}.background`;
  const value = useSiteContent(key, initialValues[key] ?? "forest");
  const background = page ? resolvePageBackground(value) : "forest";
  return <BackgroundContext.Provider value={background}><div className={styles.scope} data-page-background={background} data-background-page={page ?? undefined}>{children}</div></BackgroundContext.Provider>;
}

export function usePageBackground() { return useContext(BackgroundContext); }

export function JournalPaperBackground({ className }: { className?: string }) {
  return <div className={`${styles.paper} ${className ?? ""}`} data-journal-paper-background aria-hidden="true" />;
}
