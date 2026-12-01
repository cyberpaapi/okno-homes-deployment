import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HospitalityPearlBackground } from "./HospitalityPearlBackground";

let reduced: boolean;
let visibility: DocumentVisibilityState;
let motionQuery: MediaQueryList;
let intersection: IntersectionObserverCallback;
const observe = vi.fn();
const disconnect = vi.fn();

function renderBackground(withFooter = false) {
  const view = render(<><main><HospitalityPearlBackground /></main>{withFooter && <footer data-component="site-footer" />}</>);
  const video = view.container.querySelector("video")!;
  const surface = video.parentElement!;
  return { ...view, video, surface };
}

function setInView(inView: boolean, page: Element) {
  act(() => intersection([{ isIntersecting: inView, target: page } as IntersectionObserverEntry], {} as IntersectionObserver));
}

function setMenu(active: boolean) {
  act(() => window.dispatchEvent(new CustomEvent("okno-public-menu-activity", { detail: { active } })));
}

function setVisibility(next: DocumentVisibilityState) {
  visibility = next;
  fireEvent(document, new Event("visibilitychange"));
}

beforeEach(() => {
  reduced = false;
  visibility = "visible";
  observe.mockClear();
  disconnect.mockClear();
  delete document.documentElement.dataset.oknoPublicMenuActive;
  motionQuery = new EventTarget() as MediaQueryList;
  Object.defineProperty(motionQuery, "matches", { get: () => reduced });
  vi.stubGlobal("matchMedia", vi.fn(() => motionQuery));
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback) { intersection = callback; }
    observe = observe;
    disconnect = disconnect;
  });
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    top: 0, bottom: 900, left: 0, right: 1440, width: 1440, height: 900, x: 0, y: 0, toJSON: () => ({}),
  });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function () {
    Object.defineProperty(this, "paused", { configurable: true, value: false });
    this.dispatchEvent(new Event("playing"));
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function () {
    Object.defineProperty(this, "paused", { configurable: true, value: true });
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.oknoPublicMenuActive;
});

describe("HospitalityPearlBackground", () => {
  it("plays the acquired native video with responsive sources and observes the page", () => {
    const { video, surface } = renderBackground();
    expect(video.muted).toBe(true);
    expect(video).toHaveAttribute("loop");
    expect(video).toHaveAttribute("playsinline");
    expect(video).toHaveAttribute("preload", "none");
    expect(video).toHaveAttribute("poster", "/assets/hospitality/pearl-iridescent-silk-poster.webp");
    expect(video).not.toHaveAttribute("autoplay");
    expect(video.querySelector('source[media="(max-width: 700px)"]')).toHaveAttribute("src", "/assets/hospitality/pearl-iridescent-silk-mobile.mp4");
    expect(video.querySelector("source:not([media])")).toHaveAttribute("src", "/assets/hospitality/pearl-iridescent-silk-desktop.mp4");
    expect(observe).toHaveBeenCalledWith(surface.parentElement);
    expect(surface).toHaveAttribute("aria-hidden", "true");
    expect(surface).toHaveAttribute("data-video-visible", "true");
    expect(video.playbackRate).toBe(1);
  });

  it("retains the same video and playback position through scrolling and rerenders", () => {
    const view = renderBackground();
    view.video.currentTime = 2.75;
    vi.mocked(view.video.play).mockClear();
    fireEvent.scroll(window);
    view.rerender(<main><HospitalityPearlBackground /></main>);
    fireEvent.scroll(window);
    expect(view.container.querySelector("video")).toBe(view.video);
    expect(view.video.currentTime).toBe(2.75);
    expect(view.video.play).not.toHaveBeenCalled();
  });

  it("pauses for hidden documents and resumes at the retained position", () => {
    const { video } = renderBackground();
    video.currentTime = 3.25;
    vi.mocked(video.play).mockClear();
    setVisibility("hidden");
    expect(video.paused).toBe(true);
    expect(video.play).not.toHaveBeenCalled();
    setVisibility("visible");
    expect(video.paused).toBe(false);
    expect(video.play).toHaveBeenCalledOnce();
    expect(video.currentTime).toBe(3.25);
  });

  it("waits for every pause reason to clear before resuming", () => {
    const { video, surface } = renderBackground();
    setMenu(true);
    expect(video.paused).toBe(true);
    setInView(false, surface.parentElement!);
    vi.mocked(video.play).mockClear();
    setMenu(false);
    expect(video.play).not.toHaveBeenCalled();
    setVisibility("hidden");
    setInView(true, surface.parentElement!);
    expect(video.play).not.toHaveBeenCalled();
    setVisibility("visible");
    expect(video.play).toHaveBeenCalledOnce();
    expect(video.paused).toBe(false);
  });

  it("keeps the same video playing with only the footer visible and pauses when both regions leave", () => {
    const view = renderBackground(true);
    const page = view.surface.parentElement!;
    const footer = view.container.querySelector("footer")!;
    expect(observe).toHaveBeenCalledWith(footer);
    view.video.currentTime = 2.75;
    vi.mocked(view.video.pause).mockClear();
    setInView(true, footer);
    setInView(false, page);
    expect(view.video.pause).not.toHaveBeenCalled();
    expect(view.video.paused).toBe(false);
    expect(view.container.querySelector("video")).toBe(view.video);
    expect(view.video.currentTime).toBe(2.75);

    setMenu(true);
    expect(view.video.paused).toBe(true);
    setMenu(false);
    expect(view.video.paused).toBe(false);
    setInView(false, footer);
    expect(view.video.paused).toBe(true);
    setInView(true, footer);
    expect(view.video.paused).toBe(false);
    expect(view.video.currentTime).toBe(2.75);
  });

  it.each(["menu", "hidden", "offscreen"])("does not start with an initial %s pause", reason => {
    if (reason === "menu") document.documentElement.dataset.oknoPublicMenuActive = "true";
    if (reason === "hidden") visibility = "hidden";
    if (reason === "offscreen") vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockReturnValue({
      top: -2000, bottom: -1000, left: 0, right: 1440, width: 1440, height: 1000, x: 0, y: -2000, toJSON: () => ({}),
    });
    const { video, surface } = renderBackground();
    expect(video.play).not.toHaveBeenCalled();
    expect(surface).toHaveAttribute("data-video-visible", "false");
  });

  it("keeps the static poster for reduced motion and responds to live preference changes", () => {
    reduced = true;
    const { video, surface } = renderBackground();
    expect(video.play).not.toHaveBeenCalled();
    expect(surface).toHaveAttribute("data-video-visible", "false");
    act(() => { reduced = false; motionQuery.dispatchEvent(new Event("change")); });
    expect(video.play).toHaveBeenCalledOnce();
    expect(surface).toHaveAttribute("data-video-visible", "true");
    video.currentTime = 1.25;
    act(() => { reduced = true; motionQuery.dispatchEvent(new Event("change")); });
    expect(video.paused).toBe(true);
    expect(surface).toHaveAttribute("data-video-visible", "false");
    expect(video.currentTime).toBe(1.25);
  });

  it("retains the poster if autoplay is rejected", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValue(new DOMException("Autoplay blocked", "NotAllowedError"));
    const { video, surface } = renderBackground();
    await act(async () => { await Promise.resolve(); });
    expect(video.play).toHaveBeenCalledOnce();
    expect(surface).toHaveAttribute("data-video-visible", "false");
    expect(video).toHaveAttribute("poster", "/assets/hospitality/pearl-iridescent-silk-poster.webp");
  });

  it("returns to the poster after a playback error without repeatedly retrying", () => {
    const { video, surface } = renderBackground();
    expect(surface).toHaveAttribute("data-video-visible", "true");
    fireEvent.error(video);
    expect(surface).toHaveAttribute("data-video-visible", "false");
    expect(video.paused).toBe(true);
    vi.mocked(video.play).mockClear();
    setVisibility("hidden");
    setVisibility("visible");
    expect(video.play).not.toHaveBeenCalled();
  });

  it("removes listeners, disconnects the observer and pauses on unmount", () => {
    const documentRemove = vi.spyOn(document, "removeEventListener");
    const windowRemove = vi.spyOn(window, "removeEventListener");
    const queryRemove = vi.spyOn(motionQuery, "removeEventListener");
    const { video, unmount } = renderBackground();
    const videoRemove = vi.spyOn(video, "removeEventListener");
    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(video.paused).toBe(true);
    expect(documentRemove).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
    expect(windowRemove).toHaveBeenCalledWith("okno-public-menu-activity", expect.any(Function));
    expect(queryRemove).toHaveBeenCalledWith("change", expect.any(Function));
    expect(videoRemove).toHaveBeenCalledWith("playing", expect.any(Function));
    expect(videoRemove).toHaveBeenCalledWith("error", expect.any(Function));
    vi.mocked(video.play).mockClear();
    setMenu(false);
    setVisibility("visible");
    act(() => motionQuery.dispatchEvent(new Event("change")));
    expect(video.play).not.toHaveBeenCalled();
  });
});
