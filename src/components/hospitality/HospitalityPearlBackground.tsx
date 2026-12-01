"use client";

import { useEffect, useRef } from "react";
import styles from "./HospitalityExperience.module.css";

const poster = "/assets/hospitality/pearl-iridescent-silk-poster.webp";

export function HospitalityPearlBackground() {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const surface = surfaceRef.current;
    const video = videoRef.current;
    const page = surface?.parentElement;
    if (!surface || !video || !page) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const footer = document.querySelector('[data-component="site-footer"]');
    const regions = footer ? [page, footer] : [page];
    const visibleRegions = new Map(regions.map(region => {
      const bounds = region.getBoundingClientRect();
      return [region, bounds.bottom > 0 && bounds.top < window.innerHeight] as const;
    }));
    let menuOpen = document.documentElement.dataset.oknoPublicMenuActive === "true";
    let disposed = false;
    let failed = false;
    let playbackRequest = 0;

    const mayPlay = () => !disposed && !failed && !reduced.matches && !menuOpen
      && document.visibilityState !== "hidden" && [...visibleRegions.values()].some(Boolean);

    const syncPlayback = () => {
      const request = ++playbackRequest;
      if (!mayPlay()) {
        video.pause();
        if (reduced.matches) surface.dataset.videoVisible = "false";
        return;
      }
      // Native playback owns timing and looping. Pause/resume never seeks or
      // changes a source, so crossing a section retains this element and phase.
      void video.play()?.catch(() => {
        if (!disposed && request === playbackRequest) surface.dataset.videoVisible = "false";
      });
    };
    const onPlaying = () => {
      if (mayPlay()) surface.dataset.videoVisible = "true";
      else video.pause();
    };
    const onError = () => {
      failed = true;
      surface.dataset.videoVisible = "false";
      syncPlayback();
    };
    const onMenuActivity = (event: Event) => {
      const detail = (event as CustomEvent<{ active?: boolean }>).detail;
      if (typeof detail?.active !== "boolean") return;
      menuOpen = detail.active;
      syncPlayback();
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (visibleRegions.has(entry.target)) visibleRegions.set(entry.target, entry.isIntersecting);
      }
      syncPlayback();
    });

    video.muted = true;
    video.addEventListener("playing", onPlaying);
    video.addEventListener("error", onError);
    document.addEventListener("visibilitychange", syncPlayback);
    window.addEventListener("okno-public-menu-activity", onMenuActivity);
    reduced.addEventListener("change", syncPlayback);
    // The same field continues through the shared footer. Observe both content
    // regions, since the fixed background itself would always be "visible".
    regions.forEach(region => observer.observe(region));
    syncPlayback();

    return () => {
      disposed = true;
      playbackRequest += 1;
      observer.disconnect();
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("error", onError);
      document.removeEventListener("visibilitychange", syncPlayback);
      window.removeEventListener("okno-public-menu-activity", onMenuActivity);
      reduced.removeEventListener("change", syncPlayback);
      video.pause();
    };
  }, []);

  return (
    <div ref={surfaceRef} className={`${styles.viewportBackground} ${styles.pearlBackground}`} data-hospitality-pearl-background data-video-visible="false" aria-hidden="true">
      <video ref={videoRef} className={styles.pearlVideo} muted loop playsInline preload="none" poster={poster} tabIndex={-1}>
        <source src="/assets/hospitality/pearl-iridescent-silk-mobile.mp4" type="video/mp4" media="(max-width: 700px)" />
        <source src="/assets/hospitality/pearl-iridescent-silk-desktop.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
