"use client";

import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getSnapshot() {
  return window.matchMedia(query).matches;
}

function getServerSnapshot() {
  return false;
}

/** Keep server markup stable, then follow the live OS/browser preference. */
export function useTestimonialMotionPreference() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const phoneQuery = "(max-width: 700px)";
function subscribePhone(onChange: () => void) {
  const media = window.matchMedia(phoneQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
function getPhoneSnapshot() { return window.matchMedia(phoneQuery).matches; }

/** The phone reading layout follows the viewport, including live resizing. */
export function useTestimonialPhoneLayout() {
  return useSyncExternalStore(subscribePhone, getPhoneSnapshot, getServerSnapshot);
}
