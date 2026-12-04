import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { backgroundPage, PageBackground, resolvePageBackground, usePageBackground } from "./PageBackground";
import { contentFieldsById } from "@/data/adminContent";
import { SilkBackground } from "@/components/projects/21st/SilkBackground";

const state = vi.hoisted(() => ({ values: {} as Record<string, string> }));
vi.mock("@/lib/useSiteContent", () => ({ useSiteContent: (id: string, fallback: string) => state.values[id] ?? fallback }));
function CurrentBackground() { return <output>{usePageBackground()}</output>; }

describe("per-page background publication", () => {
  it("isolates independent pages and excludes admin and the protected configurator", () => {
    expect(backgroundPage("/projects/kray")).toBe("projects");
    expect(backgroundPage("/hero-v2")).toBe("home");
    expect(backgroundPage("/models/signature/kioo")).toBe("models.signature");
    expect(backgroundPage("/models/signature/forza/configure")).toBeNull();
    expect(backgroundPage("/admin")).toBeNull();
  });

  it("uses published paper in the first render and restores the existing green default", () => {
    state.values = {};
    const view = render(<PageBackground page="projects" initialValues={{ "projects.background": "paper" }}><CurrentBackground /></PageBackground>);
    expect(screen.getByRole("status")).toHaveTextContent("paper");
    state.values = { "projects.background": "forest", "about.background": "paper" };
    view.rerender(<PageBackground page="projects"><CurrentBackground /></PageBackground>);
    expect(screen.getByRole("status")).toHaveTextContent("forest");
    view.unmount();
    state.values = {};
  });

  it("substitutes the Journal texture without mounting an animated canvas", () => {
    const view = render(<PageBackground page="process" initialValues={{ "process.background": "paper" }}><SilkBackground /></PageBackground>);
    expect(view.container.querySelector("[data-journal-paper-background]")).not.toBeNull();
    expect(view.container.querySelector("canvas")).toBeNull();
  });

  it("maps existing white Hospitality publications to paper and unknown values to green", () => {
    expect(resolvePageBackground("pearl")).toBe("paper");
    expect(resolvePageBackground("unexpected")).toBe("forest");
    expect(contentFieldsById.get("hospitality.background")?.options).toEqual([{ value: "forest", label: "Forest green" }, { value: "pearl", label: "Journal paper texture" }]);
  });

  it("exposes editable page choices while retaining the authored default and removing retired copy", () => {
    for (const page of ["home", "projects", "process", "models", "models.signature", "models.bespoke", "about", "testimonials", "sustainability", "enquiry"]) {
      const field = contentFieldsById.get(`${page}.background`);
      expect(field?.defaultValue).toBe("forest");
      expect(field?.options?.map(option => option.value)).toEqual(["forest", "paper"]);
    }
    expect(contentFieldsById.has("enquiry.reassurance")).toBe(false);
  });
});
