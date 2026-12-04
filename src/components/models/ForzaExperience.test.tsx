import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  waitForElementToBeRemoved,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gazePrototype, oknoModels } from "@/data/models";
import ForzaExperience from "./ForzaExperience";
import { clampProgress, mapProgressToTime } from "./forzaMotion";
import { exploreVariantId } from "@/data/configurator/studio/variantIds";
import { signatureModelDefaults, signaturePlanDefaults } from "@/lib/signatureCollections";

const cms = vi.hoisted(() => ({
  values: {} as Record<string, string>,
  collections: {} as Record<string, { id: string; fields: Record<string, string> }[]>,
}));
vi.mock("@/lib/useSiteContent", () => ({
  useSiteContentMap: () => cms.values,
  useSiteCollectionsMap: () => cms.collections,
  useSiteCollection: (id: string, fallback: { id: string; fields: Record<string, string> }[]) =>
    Object.hasOwn(cms.collections, id) ? cms.collections[id] : fallback,
}));

beforeEach(() => {
  vi.stubGlobal("matchMedia", vi.fn(query => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  cms.values = {};
  cms.collections = {};
});

afterEach(() => vi.unstubAllGlobals());

const forza = oknoModels.find((model) => model.slug === "forza");
const kray = oknoModels.find((model) => model.slug === "kray");
const tengo = oknoModels.find((model) => model.slug === "tengo");
const trib = oknoModels.find((model) => model.slug === "trib");
const octapod = oknoModels.find((model) => model.slug === "octapod");

if (!forza || !kray || !tengo || !trib || !octapod) {
  throw new Error("Signature model fixtures are missing");
}

const signatureModels = [forza, kray, gazePrototype, tengo, trib, octapod];

describe("ForzaExperience", () => {
  it("lets an actual history event interrupt a pending model selection", async () => {
    const view = render(<ForzaExperience models={signatureModels} initialModelSlug="forza" onSelectModel={vi.fn()} />);
    const scrolling = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    const dock = screen.getByRole("group", { name: "Signature models" });
    fireEvent.click(within(dock).getByRole("button", { name: "Kray" }));
    await act(async () => {
      window.dispatchEvent(new PopStateEvent("popstate"));
      view.rerender(<ForzaExperience models={signatureModels} initialModelSlug="tengo" initialPlanFilter="3-bhk" onSelectModel={vi.fn()} />);
    });
    await waitFor(() => expect(screen.getByRole("heading", { name: "Tengo" })).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "3 BHK", exact: true })).toHaveAttribute("aria-pressed", "true");
    expect(within(dock).getByRole("button", { name: "Tengo" })).toHaveAttribute("aria-pressed", "true");
    scrolling.mockRestore();
  });

  it("returns to unchanged URL props when history cancels an optimistic selection", async () => {
    const view = render(<ForzaExperience models={signatureModels} initialModelSlug="forza" onSelectModel={vi.fn()} />);
    const scrolling = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    const dock = screen.getByRole("group", { name: "Signature models" });
    fireEvent.click(within(dock).getByRole("button", { name: "Kray" }));
    await act(async () => { window.dispatchEvent(new PopStateEvent("popstate")); });
    await waitFor(() => expect(within(dock).getByRole("button", { name: "Forza" })).toHaveAttribute("aria-pressed", "true"));
    expect(view.container.querySelector("[data-model-selection]")).toHaveAttribute("data-model-selection", "forza");
    scrolling.mockRestore();
  });

  it("reconciles open details from URL history while preserving in-panel variant choices", async () => {
    const view = render(<ForzaExperience models={signatureModels} initialModelSlug="tengo" initialDetailsOpen initialVariantId="3-bhk" />);
    const dock = screen.getByRole("group", { name: "Signature models", hidden: true });
    expect(within(screen.getByRole("dialog", { name: "Tengo" })).getByRole("link", { name: "Configure — Tengo" })).toHaveAttribute("href", "/models/signature/tengo/configure?variant=3-bhk");
    await act(async () => view.rerender(<ForzaExperience models={signatureModels} initialModelSlug="kray" initialDetailsOpen initialVariantId="studio" />));
    const dialog = screen.getByRole("dialog", { name: "Kray" });
    expect(within(dialog).getByRole("link", { name: "Configure — Kray" })).toHaveAttribute("href", "/models/signature/kray/configure?variant=studio");
    fireEvent.click(within(dialog).getByRole("tab", { name: "Kray 1 BHK" }));
    await act(async () => view.rerender(<ForzaExperience models={signatureModels} initialModelSlug="kray" initialDetailsOpen initialVariantId="studio" />));
    expect(within(dialog).getByRole("link", { name: "Configure — Kray" })).toHaveAttribute("href", "/models/signature/kray/configure?variant=1-bhk");
    expect(screen.getByRole("group", { name: "Signature models", hidden: true })).toBe(dock);
  });

  it("keeps rapid pointer choices ahead of older pending URL updates", async () => {
    const selected = vi.fn();
    const view = render(<ForzaExperience models={signatureModels} initialModelSlug="forza" onSelectModel={selected} />);
    const choices = screen.getByRole("group", { name: "Signature models" });
    const kray = within(choices).getByRole("button", { name: "Kray" });
    const gaze = within(choices).getByRole("button", { name: "Gaze" });
    const scrolling = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    fireEvent.click(kray);
    fireEvent.click(gaze);
    expect(gaze).toHaveAttribute("aria-pressed", "true");
    view.rerender(<ForzaExperience models={signatureModels} initialModelSlug="kray" onSelectModel={selected} />);
    expect(gaze).toHaveAttribute("aria-pressed", "true");
    view.rerender(<ForzaExperience models={signatureModels} initialModelSlug="gaze" onSelectModel={selected} />);
    await act(async () => {});
    view.rerender(<ForzaExperience models={signatureModels} initialModelSlug="kray" onSelectModel={selected} />);
    await waitFor(() => expect(kray).toHaveAttribute("aria-pressed", "true"));
    expect(within(choices).getByRole("button", { name: "Gaze" })).toBe(gaze);
    expect(choices.querySelectorAll('[data-model-selection]')).toHaveLength(1);
    expect(selected.mock.calls.map(([slug]) => slug)).toEqual(["kray", "gaze"]);
    scrolling.mockRestore();
  });

  it("retains model controls while the shared selection marker follows URL history", async () => {
    const view = render(<ForzaExperience models={signatureModels} initialModelSlug="forza" />);
    const choices = screen.getByRole("group", { name: "Signature models" });
    const forzaButton = within(choices).getByRole("button", { name: "Forza" });
    const krayButton = within(choices).getByRole("button", { name: "Kray" });
    const scrolling = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    fireEvent.click(krayButton);
    expect(krayButton).toHaveAttribute("aria-pressed", "true");
    expect(choices.querySelector('[data-model-selection="kray"]')).toBeInTheDocument();
    view.rerender(<ForzaExperience models={signatureModels} initialModelSlug="kray" />);
    expect(within(choices).getByRole("button", { name: "Kray" })).toBe(krayButton);
    view.rerender(<ForzaExperience models={signatureModels} initialModelSlug="forza" />);
    expect(within(choices).getByRole("button", { name: "Forza" })).toBe(forzaButton);
    await waitFor(() => expect(forzaButton).toHaveAttribute("aria-pressed", "true"));
    expect(choices.querySelectorAll('[data-model-selection]')).toHaveLength(1);
    expect(choices.querySelector('[data-model-selection="forza"]')).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "2 BHK", exact: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "3 BHK", exact: true })).toBeInTheDocument();
    scrolling.mockRestore();
  });

  it("selects a visible matching model when a floor-plan filter excludes the active house", () => {
    cms.collections["signature.models"] = [
      { id: "studio", fields: { name: "Studio house", mediaMode: "image", poster: "/studio.webp" } },
      { id: "hidden", fields: { name: "Hidden house", mediaMode: "image", gridVisibility: "hidden", poster: "/hidden.webp" } },
      { id: "visible", fields: { name: "Visible house", mediaMode: "image", poster: "/visible.webp" } },
    ];
    cms.collections["signature.plans"] = [
      { id: "studio-plan", fields: { modelId: "studio", name: "Studio", area: "Area on request", price: "Price on request", spaces: "On request" } },
      { id: "hidden-plan", fields: { modelId: "hidden", name: "2 BHK", area: "Area on request", price: "Price on request", spaces: "On request" } },
      { id: "visible-plan", fields: { modelId: "visible", name: "2 BHK", area: "Area on request", price: "Price on request", spaces: "On request" } },
    ];
    const onSelectModel = vi.fn();
    render(<ForzaExperience models={signatureModels} initialModelSlug="studio" onSelectModel={onSelectModel} />);
    fireEvent.click(screen.getByRole("button", { name: "2 BHK" }));
    expect(screen.getByRole("heading", { name: "Visible house" })).toBeInTheDocument();
    expect(onSelectModel).toHaveBeenLastCalledWith("visible", "2-bhk");
    expect(screen.queryByRole("button", { name: "Hidden house" })).not.toBeInTheDocument();
  });
  it("opens an image-only model with its own hero and Explore without films or borrowed story", async () => {
    cms.collections["signature.models"] = [{ id: "retreat", fields: { name: "Retreat", mediaMode: "image", poster: "/qa/retreat.webp", posterAlt: "Retreat front exterior", gallery: "[]" } }];
    cms.collections["signature.plans"] = [{ id: "retreat-plan-1", fields: { modelId: "retreat", name: "Studio", area: "Area on request", price: "Price on request", spaces: "Spaces on request" } }];
    const ready = vi.fn();
    const view = render(<ForzaExperience models={signatureModels} initialModelSlug="retreat" onMediaReady={ready} />);
    expect(view.container.querySelector("video")).toBeNull();
    expect(screen.queryByText("Scroll to rotate")).not.toBeInTheDocument();
    expect(screen.queryByText("Aperture")).not.toBeInTheDocument();
    expect(screen.queryByText(/Loading Retreat/)).not.toBeInTheDocument();
    fireEvent.load(screen.getByAltText("Retreat front exterior"));
    await waitFor(() => expect(ready).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: /Configure/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dialog = screen.getByRole("dialog", { name: "Retreat" });
    expect(within(dialog).getByAltText("Retreat exterior").getAttribute("src")).toContain("retreat.webp");
    expect(within(dialog).getByText("On request")).toBeInTheDocument();
    expect(within(dialog).queryByText("90 days")).not.toBeInTheDocument();
  });

  it("keeps both Configure entries hidden when a supplied model is intentionally disabled", () => {
    cms.collections["signature.models"] = signatureModelDefaults.map(model => model.id === "forza" ? { ...model, fields: { ...model.fields, configureVisibility: "hidden" } } : model);
    render(<ForzaExperience models={signatureModels} initialDetailsOpen />);
    expect(screen.queryByRole("link", { name: /Configure/ })).not.toBeInTheDocument();
  });

  it("keeps the own poster and Explore usable when a film fails", async () => {
    const ready = vi.fn();
    const view = render(<ForzaExperience models={signatureModels} onMediaReady={ready} />);
    const poster = view.container.querySelector("[data-signature-poster]")!;
    const video = view.container.querySelector("video")!;
    expect(poster).toBeInTheDocument();
    fireEvent.error(video);
    expect(view.container.querySelector("video")).toBeNull();
    expect(poster).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Loading Forza")).not.toBeInTheDocument());
    expect(ready).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    expect(screen.getByRole("dialog", { name: "Forza" })).toBeInTheDocument();
  });

  it("makes a late GLB optional without substituting a film for an image-only model", () => {
    cms.collections["signature.models"] = [{ id: "retreat", fields: { name: "Retreat", mediaMode: "image", poster: "/qa/retreat.webp", configuratorModel: "/api/site-media/retreat.glb" } }];
    const view = render(<ForzaExperience models={signatureModels} initialModelSlug="retreat" initialDetailsOpen />);
    expect(view.container.querySelector("video")).toBeNull();
    expect(screen.getAllByRole("link", { name: "Configure — Retreat" })).toHaveLength(2);
    expect(screen.getByRole("dialog", { name: "Retreat" })).toBeInTheDocument();
  });

  it("keeps edited names and explicit empty galleries authoritative over defaults", () => {
    cms.values["models.signature.forza.display-name"] = "Old scalar name";
    cms.collections["signature.models"] = signatureModelDefaults.map(model => model.id === "forza" ? { ...model, fields: { ...model.fields, name: "New Forza", poster: "/qa/new-forza.webp", gallery: "[]" } } : model);
    cms.collections["signature.gallery.forza"] = [{ id: "old", fields: { label: "Old view", image: "/qa/old.webp", alt: "Old gallery" } }];
    render(<ForzaExperience models={signatureModels} initialDetailsOpen />);
    expect(screen.getByRole("heading", { name: "New Forza", level: 1 })).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Signature models" })).getByRole("button", { name: "New Forza" })).toBeInTheDocument();
    const dialog = screen.getByRole("dialog", { name: "New Forza" });
    expect(within(dialog).queryByAltText("Old gallery")).not.toBeInTheDocument();
    expect(within(dialog).getByAltText("New Forza exterior").getAttribute("src")).toContain("new-forza.webp");
  });

  it("handles an explicit empty roster without reviving a default model", () => {
    cms.collections["signature.models"] = [];
    const view = render(<ForzaExperience models={signatureModels} />);
    expect(screen.getByText("The collection is being updated.")).toBeInTheDocument();
    expect(view.container.querySelector("video")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Forza" })).not.toBeInTheDocument();
  });

  it('loads one rotation decoder on phones without the hidden refinement video', () => {
    const previous = window.matchMedia;
    window.matchMedia = vi.fn(query => ({ matches: query === '(max-width: 700px)', addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
    try {
      const view = render(<ForzaExperience models={signatureModels} />);
      expect(view.container.querySelectorAll('video')).toHaveLength(1);
      expect(view.container.querySelector('source[src*="1080p"]')).toBeNull();
      expect(screen.getByRole('button', { name: 'Explore details' })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Configure — Forza" })).toHaveAttribute("href", "/models/signature/forza/configure");
      view.unmount();
    } finally { window.matchMedia = previous; }
  });
  it("keeps the mobile Floor plan and Models pickers synchronized with details and configure links", async () => {
    const previous = window.matchMedia;
    window.matchMedia = vi.fn(query => ({ matches: query === "(max-width: 700px)", addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    try {
      const view = render(<ForzaExperience models={signatureModels} />);
      const plans = screen.getByRole("button", { name: "Floor plan" });
      const models = screen.getByRole("button", { name: "Models" });
      expect(view.container.querySelector("select")).toBeNull();
      fireEvent.click(models);
      let options = screen.getByRole("listbox", { name: "Models" });
      expect(within(options).getByRole("option", { name: "Forza" })).toHaveFocus();
      fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
      expect(within(options).getByRole("option", { name: "Kray" })).toHaveFocus();
      fireEvent.click(within(options).getByRole("option", { name: "Kray" }));
      expect(models).toHaveFocus();
      expect(models).toHaveAttribute("aria-expanded", "false");
      await waitFor(() => expect(screen.getByRole("heading", { name: "Kray" })).toBeInTheDocument());

      fireEvent.click(plans);
      options = screen.getByRole("listbox", { name: "Floor plan" });
      expect(within(options).getAllByRole("option").map(option => option.textContent?.replace(/\s+/g, " ").trim())).toEqual([
        "All", "Studio", "2 BHK", "3 BHK",
      ]);
      fireEvent.click(within(options).getByRole("option", { name: "3 BHK" }));
      expect(plans).toHaveFocus();
      await waitFor(() => expect(screen.getByRole("heading", { name: "Tengo" })).toBeInTheDocument());
      expect(screen.getByRole("link", { name: "Configure — Tengo" })).toHaveAttribute(
        "href", "/models/signature/tengo/configure?variant=3-bhk",
      );
      fireEvent.click(models);
      options = screen.getByRole("listbox", { name: "Models" });
      expect(within(options).getAllByRole("option").map(option => option.textContent)).toEqual(["Tengo", "Tish"]);
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
      expect(models).toHaveFocus();
      expect(models).toHaveAttribute("aria-expanded", "false");

      fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
      const dialog = screen.getByRole("dialog", { name: "Tengo" });
      expect(within(dialog).getByRole("tab", { name: "Three-bedroom" })).toHaveAttribute("aria-selected", "true");
      expect(within(dialog).getByRole("link", { name: "Configure — Tengo" })).toHaveAttribute(
        "href", "/models/signature/tengo/configure?variant=3-bhk",
      );
      view.unmount();
    } finally {
      window.matchMedia = previous;
      scrollTo.mockRestore();
    }
  });
  it("retains a custom Configure action and exposes only the selected gallery label on phones", () => {
    vi.stubGlobal("matchMedia", vi.fn(query => ({ matches: query === "(max-width: 700px)", addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    cms.values = { "models.signature.detail.configure-action": "Tailor this home" };
    render(<ForzaExperience models={signatureModels} />);
    expect(screen.getByRole("link", { name: "Tailor this home — Forza" })).toHaveAttribute("href", "/models/signature/forza/configure");
    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dialog = screen.getByRole("dialog", { name: "Forza" });
    const dock = within(dialog).getByRole("tablist", { name: "Choose a view of Forza" });
    expect(within(dock).getByRole("tab", { name: "Kitchen" })).toHaveAttribute("aria-selected", "true");
    expect(within(dock).getByRole("tab", { name: "Bedroom" }).textContent).toBe("");
    fireEvent.keyDown(within(dock).getByRole("tab", { name: "Kitchen" }), { key: "ArrowRight" });
    expect(within(dock).getByRole("tab", { name: "Living" })).toHaveFocus();
    expect(within(dock).getByRole("tab", { name: "Living" })).toHaveAttribute("aria-selected", "true");
  });

  it("shows stable desktop Enquire and icon actions while retaining text gallery tabs", () => {
    const view = render(<ForzaExperience models={signatureModels} />);
    expect(screen.getByRole("link", { name: "Configure — Forza" }).querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Explore details" }).querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Enquire" })).toHaveAttribute("href", "/enquiry?intent=home&model=forza");
    expect(view.container.querySelector("select")).toBeNull();
    expect(screen.queryByRole("button", { name: "Floor plan" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dock = within(screen.getByRole("dialog")).getByRole("tablist", { name: "Choose a view of Forza" });
    within(dock).getAllByRole("tab").forEach(tab => {
      expect(tab.textContent).not.toBe("");
      expect(tab.querySelector("svg")).toBeNull();
      expect(tab).not.toHaveAttribute("tabindex");
    });
  });

  it("uses in-page pill choices on tablets without changing the desktop film decoders", async () => {
    vi.stubGlobal("matchMedia", vi.fn(query => ({ matches: query === "(max-width: 1100px)", addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    const view = render(<ForzaExperience models={signatureModels} initialModelSlug="kray" />);
    expect(view.container.querySelector("select")).toBeNull();
    expect(view.container.querySelectorAll("video")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Models" }));
    const choices = screen.getByRole("listbox", { name: "Models" });
    fireEvent.click(within(choices).getByRole("option", { name: "Forza" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Forza" })).toBeInTheDocument());
    expect(screen.getByRole("link", { name: "Enquire" })).toHaveAttribute("href", "/enquiry?intent=home&model=forza");
    expect(screen.getByRole("link", { name: "Configure — Forza" })).toHaveAttribute("href", "/models/signature/forza/configure");
  });

  it("preserves the selected model and moves picker focus to its wider control on resize", async () => {
    let phone = true;
    const listeners = new Set<() => void>();
    vi.stubGlobal("matchMedia", vi.fn(query => ({
      get matches() { return query === "(max-width: 700px)" && phone; },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    })));
    const view = render(<ForzaExperience models={signatureModels} initialModelSlug="kray" />);
    fireEvent.click(screen.getByRole("button", { name: "Models" }));
    expect(within(screen.getByRole("listbox", { name: "Models" })).getByRole("option", { name: "Kray" })).toHaveFocus();
    act(() => { phone = false; listeners.forEach(listener => listener()); });
    expect(screen.getByRole("heading", { name: "Kray" })).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Signature models" })).getByRole("button", { name: "Kray" })).toHaveFocus();
    expect(screen.getByRole("link", { name: "Configure — Kray" })).toHaveAttribute("href", "/models/signature/kray/configure?variant=studio");
    expect(view.container.querySelectorAll("video")).toHaveLength(2);
    act(() => { phone = true; listeners.forEach(listener => listener()); });
    expect(screen.getByRole("button", { name: "Models" })).toHaveAttribute("aria-expanded", "false");
    expect(view.container.querySelectorAll("video")).toHaveLength(1);
  });

  it("returns to the requested model and stable variant instead of reopening Forza", () => {
    render(<ForzaExperience models={signatureModels} initialModelSlug="kray" initialDetailsOpen initialVariantId="1-bhk" />);
    const dialog = screen.getByRole("dialog", { name: "Kray" });
    expect(within(dialog).getByRole("tab", { name: "Kray 1 BHK" })).toHaveAttribute("aria-selected", "true");
    expect(within(dialog).getByRole("link", { name: "Configure — Kray" })).toHaveAttribute("href", "/models/signature/kray/configure?variant=1-bhk");
    expect(within(screen.getByRole("group", { name: "Signature models" })).getByRole("button", { name: "Kray" })).toHaveAttribute("aria-pressed", "true");
  });

  it.each(["gaze", "trib", "octapod"])("hides both configure entries for %s without an editable house", slug => {
    render(<ForzaExperience models={signatureModels} initialModelSlug={slug} />);
    expect(screen.queryByRole("link", { name: /Configure/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    expect(within(screen.getByRole("dialog")).queryByRole("link", { name: /Configure/ })).not.toBeInTheDocument();
  });

  it("shows and removes both entries as a model receives or loses its published GLB", () => {
    cms.collections["signature.models"] = signatureModelDefaults.map(record => record.id === "gaze"
      ? { ...record, fields: { ...record.fields, configuratorModel: "/api/site-media/gaze.glb" } } : record);
    const view = render(<ForzaExperience models={signatureModels} initialModelSlug="gaze" initialDetailsOpen />);
    expect(screen.getAllByRole("link", { name: "Configure — Gaze" })).toHaveLength(2);
    cms.collections["signature.models"] = signatureModelDefaults;
    view.rerender(<ForzaExperience models={signatureModels} initialModelSlug="gaze" initialDetailsOpen />);
    expect(screen.queryByRole("link", { name: /Configure/ })).not.toBeInTheDocument();
  });

  it("falls back safely for a removed or unknown model link", () => {
    render(<ForzaExperience models={signatureModels} initialModelSlug="removed-model" initialDetailsOpen initialVariantId="unknown" />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Forza" })).toBeInTheDocument();
  });
  it("renders an added model and its added plan with independent media and Explore copy", async () => {
    cms.collections["signature.models"] = [...signatureModelDefaults, { id: "aurora", fields: {
      name: "Aurora", configuratorModel: "/api/site-media/aurora.glb", orbitFilm: "/qa/aurora-a.mp4", detailFilm: "/qa/aurora-b.mp4", poster: "/qa/aurora.webp",
      exploreAction: "Explore Aurora", features: JSON.stringify([{title:"Shelter",copy:"Quiet shelter"},{title:"Light",copy:"Soft light"},{title:"Space",copy:"Room to pause"}]),
      gallery: JSON.stringify([{id:"aurora-view",label:"Garden",image:"/qa/aurora.webp",alt:"Aurora in a garden"}]),
    } }];
    cms.collections["signature.plans"] = [...signaturePlanDefaults(), { id:"aurora-plan-1", fields:{modelId:"aurora",name:"Studio",area:"410 sq ft",price:"₹23 lakh",spaces:"1 bed · 1 bath"} }];
    const { container } = render(<ForzaExperience models={signatureModels} />);
    const scrollTo = vi.spyOn(window,"scrollTo").mockImplementation(() => undefined);
    fireEvent.click(within(screen.getByRole("group",{name:"Signature models"})).getByRole("button",{name:"Aurora"}));
    await waitFor(() => expect(screen.getByRole("heading",{name:"Aurora"})).toBeInTheDocument());
    expect(screen.getByText("410 sq ft")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Configure — Aurora" })).toHaveAttribute("href", "/models/signature/aurora/configure");
    expect(screen.getByText("Indicative ₹ 23 lakh")).toBeInTheDocument();
    expect(container.querySelector('source[src="/qa/aurora-a.mp4"]')).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Explore Aurora"}));
    const dialog=screen.getByRole("dialog",{name:"Aurora"});
    expect(within(dialog).getByAltText("Aurora in a garden")).toBeInTheDocument();
    scrollTo.mockRestore();
  });
  it("keeps immutable plan IDs distinct from editable names and Signature-only geometry", () => {
    expect(exploreVariantId("tengo", 0)).toBe("2-bhk");
    expect(exploreVariantId("tengo", 1)).toBe("3-bhk");
    expect(exploreVariantId("kray", 0)).toBe("studio");
    expect(exploreVariantId("kray", 1)).toBe("1-bhk");
    expect(exploreVariantId("tengo", 2)).toBeNull();
    expect(exploreVariantId("forza", 0)).toBeNull();
  });

  it("uses the published replacement poster when every preview image is removed", () => {
    cms.values = { "models.signature.forza.poster": "/test/new-forza-poster.webp" };
    cms.collections = { "signature.gallery.forza": [] };
    render(<ForzaExperience models={signatureModels} />);

    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dialog = screen.getByRole("dialog", { name: "Forza" });
    const image = within(dialog).getByAltText("Forza exterior");
    expect(image.getAttribute("src")).toContain("new-forza-poster.webp");
  });

  it("passes the selected stable plan to Configure and retains edited Explore specifications", async () => {
    cms.values = {
      "models.signature.tengo.variant-1.name": "Two-bedroom edition",
      "models.signature.tengo.variant-1.area": "1,500 sq ft",
      "models.signature.tengo.variant-1.price": "₹75 lakh",
    };
    render(<ForzaExperience models={signatureModels} />);
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole("button", { name: "Tengo" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Tengo" })).toBeInTheDocument());
    expect(screen.getByText("Two-bedroom edition")).toBeInTheDocument();
    expect(screen.getByText("1,500 sq ft")).toBeInTheDocument();
    expect(screen.getByText("Indicative ₹ 75 lakh")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dialog = screen.getByRole("dialog", { name: "Tengo" });
    expect(within(dialog).getByText("1,500 sq ft")).toBeInTheDocument();
    expect(within(dialog).getByText("Indicative ₹ 75 lakh")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: /Configure — Tengo/ })).toHaveAttribute(
      "href", "/models/signature/tengo/configure?variant=2-bhk",
    );
    const configure = within(dialog).getByRole("link", { name: /Configure — Tengo/ });
    fireEvent.keyDown(within(dialog).getByRole("tab", { name: "Two-bedroom edition" }), { key: "ArrowRight" });
    expect(within(dialog).getByRole("tab", { name: "Three-bedroom" })).toHaveFocus();
    expect(within(dialog).getAllByRole("link", { name: /Configure — Tengo/ })).toHaveLength(1);
    expect(within(dialog).getByRole("link", { name: /Configure — Tengo/ })).toBe(configure);
    const outgoing = dialog.querySelector('[data-variant-stack="0"]');
    if (outgoing) {
      expect(outgoing).toHaveAttribute("aria-hidden", "true");
      expect(outgoing).toHaveAttribute("inert");
    }
    await waitFor(() => expect(within(dialog).getByRole("link", { name: /Configure — Tengo/ })).toHaveAttribute(
      "href", "/models/signature/tengo/configure?variant=3-bhk",
    ));
    scrollTo.mockRestore();
  });

  it("clamps scroll progress before mapping it to the video duration", () => {
    expect(clampProgress(-0.4)).toBe(0);
    expect(clampProgress(1.4)).toBe(1);
    expect(mapProgressToTime(0.5, 8)).toBeCloseTo(3.9896, 3);
    expect(mapProgressToTime(2, 8)).toBeLessThan(8);
  });

  it("presents the Porsche-style Forza story without a process timeline", () => {
    render(<ForzaExperience models={signatureModels} />);

    expect(screen.getByRole("heading", { name: "Forza" })).toBeInTheDocument();
    expect(screen.getByText("Aperture")).toBeInTheDocument();
    expect(screen.getByText("Threshold")).toBeInTheDocument();
    expect(screen.queryByText(/the vault/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/delivery/i)).not.toBeInTheDocument();
  });

  it("opens the specifications, switches variants, and closes accessibly", async () => {
    render(<ForzaExperience models={signatureModels} />);

    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dialog = screen.getByRole("dialog", { name: "Forza" });
    expect(dialog).toBeInTheDocument();
    expect(dialog.querySelectorAll("[data-bento-card]")).toHaveLength(4);
    expect(within(dialog).getByText("376 sq ft")).toBeInTheDocument();

    const kitchenView = within(dialog).getByRole("tab", { name: /kitchen/i });
    expect(kitchenView).toHaveAttribute("aria-selected", "true");
    expect(within(dialog).getByAltText("Forza kitchen interior")).toBeInTheDocument();

    const bedroomView = within(dialog).getByRole("tab", { name: /bedroom/i });
    fireEvent.click(bedroomView);
    expect(bedroomView).toHaveAttribute("aria-selected", "true");
    expect(within(dialog).getByAltText("Forza bedroom interior")).toBeInTheDocument();

    const oneBedroomTab = screen.getByRole("tab", { name: "1 BHK" });
    fireEvent.click(oneBedroomTab);
    expect(oneBedroomTab).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    await waitForElementToBeRemoved(dialog, { timeout: 1_500 });
  });

  it("switches from Forza to the stitched Kray experience", async () => {
    const { container } = render(<ForzaExperience models={signatureModels} />);
    const scrollTo = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => undefined);

    fireEvent.click(screen.getByRole("button", { name: "Kray" }));

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "auto" });

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Kray" })).toBeInTheDocument();
    });
    expect(screen.getByText("Rising roofline")).toBeInTheDocument();
    await waitFor(() => {
      expect(
        container.querySelector(
          'source[src="/models/kray/video/kray-360-scroll-648p-24fps-fluid.mp4"]',
        ),
      ).toBeInTheDocument();
    });
    expect(
      container.querySelector(
        'source[src="/models/kray/video/kray-360-scroll-1080p-24fps-smooth.mp4"]',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Enquire" })).toHaveAttribute(
      "href",
      "/enquiry?intent=home&model=kray",
    );

    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dialog = screen.getByRole("dialog", { name: "Kray" });
    expect(within(dialog).getByRole("tab", { name: /living/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      within(dialog).getByAltText(
        "Kray living room looking through full-height glazing toward the mountains",
      ),
    ).toBeInTheDocument();

    scrollTo.mockRestore();
  });

  it("switches to Gaze and opens its real interior gallery", async () => {
    const { container } = render(<ForzaExperience models={signatureModels} />);
    const scrollTo = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => undefined);

    fireEvent.click(screen.getByRole("button", { name: "Gaze" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Gaze" })).toBeInTheDocument();
    });
    expect(screen.getByText("Area on request")).toBeInTheDocument();
    expect(screen.getByText("Glazed gable")).toBeInTheDocument();
    expect(
      container.querySelector(
        'source[src="/models/gaze/video/gaze-360-scroll-648p-24fps-fluid.mp4"]',
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dialog = screen.getByRole("dialog", { name: "Gaze" });
    expect(within(dialog).getByRole("tab", { name: /bedroom/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      within(dialog).getByAltText(
        "Gaze vaulted bedroom with warm timber ceiling",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Price on request")).toBeInTheDocument();

    scrollTo.mockRestore();
  });

  it("switches to the optimized Tengo orbit and opens its interior gallery", async () => {
    const { container } = render(<ForzaExperience models={signatureModels} />);
    const scrollTo = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => undefined);

    fireEvent.click(screen.getByRole("button", { name: "Tengo" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Tengo" })).toBeInTheDocument();
    });
    expect(screen.getByText("The porch")).toBeInTheDocument();
    expect(
      container.querySelector(
        'source[src="/models/tengo/video/tengo-360-scroll-648p-24fps-fluid.mp4"]',
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dialog = screen.getByRole("dialog", { name: "Tengo" });
    expect(within(dialog).getByRole("tab", { name: /living/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      within(dialog).getByAltText(
        "Tengo living room with full-height garden glazing",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("1,426 sq ft")).toBeInTheDocument();

    scrollTo.mockRestore();
  });

  it("filters the Signature collection by studio, 2 BHK, and 3 BHK plans", async () => {
    render(<ForzaExperience models={signatureModels} />);
    const scrollTo = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => undefined);
    const modelSelector = screen.getByRole("group", { name: "Signature models" });

    fireEvent.click(screen.getByRole("button", { name: "Studio" }));
    expect(within(modelSelector).getByRole("button", { name: "Forza" })).toBeInTheDocument();
    expect(within(modelSelector).getByRole("button", { name: "Octapod" })).toBeInTheDocument();
    await waitFor(() => {
      expect(within(modelSelector).queryByRole("button", { name: "Tengo" })).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "2 BHK" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Tengo" })).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(within(modelSelector).getAllByRole("button").map(button => button.textContent)).toEqual(["Tengo", "Tish", "Orgo", "X2"]);
    });
    expect(screen.getByText("1,426 sq ft")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "3 BHK" }));
    expect(screen.getByText("1,686 sq ft")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dialog = screen.getByRole("dialog", { name: "Tengo" });
    expect(within(dialog).getByRole("tab", { name: "Three-bedroom" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(within(dialog).getByText("1,686 sq ft")).toBeInTheDocument();

    scrollTo.mockRestore();
  });

  it("switches to the stitched Trib orbit and opens its real interior gallery", async () => {
    const { container } = render(<ForzaExperience models={signatureModels} />);
    const scrollTo = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => undefined);

    fireEvent.click(screen.getByRole("button", { name: "Trib" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Trib" })).toBeInTheDocument();
    });
    expect(screen.getByText("One line")).toBeInTheDocument();
    expect(
      container.querySelector(
        'source[src="/models/trib/video/trib-360-scroll-648p-24fps-fluid.mp4"]',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Enquire" })).toHaveAttribute(
      "href",
      "/enquiry?intent=home&model=trib",
    );

    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dialog = screen.getByRole("dialog", { name: "Trib" });
    expect(within(dialog).getByRole("tab", { name: /bedroom/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      within(dialog).getByAltText(
        "Trib bedroom beneath the warm timber A-frame ceiling",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("436 sq ft")).toBeInTheDocument();

    scrollTo.mockRestore();
  });

  it("switches to the stitched Octapod orbit and opens its exterior gallery", async () => {
    const { container } = render(<ForzaExperience models={signatureModels} />);
    const scrollTo = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => undefined);

    fireEvent.click(screen.getByRole("button", { name: "Octapod" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Octapod" })).toBeInTheDocument();
    });
    expect(screen.getByText("Wraparound")).toBeInTheDocument();
    expect(
      container.querySelector(
        'source[src="/models/octapod/video/octapod-360-scroll-648p-24fps-fluid.mp4"]',
      ),
    ).toBeInTheDocument();
    expect(
      container.querySelector(
        'section[aria-label="Octapod scroll-controlled 360 degree experience"]',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Enquire" })).toHaveAttribute(
      "href",
      "/enquiry?intent=home&model=octapod",
    );

    fireEvent.click(screen.getByRole("button", { name: "Explore details" }));
    const dialog = screen.getByRole("dialog", { name: "Octapod" });
    expect(
      within(dialog).getByRole("region", { name: "Octapod gallery" }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("tab", { name: /bedroom/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      within(dialog).getByAltText(
        "Octapod timber-lined bedroom with warm afternoon light",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("300 sq ft")).toBeInTheDocument();

    scrollTo.mockRestore();
  });
});
