import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect } from "react";
import type { OknoModel } from "@/data/models";
import { signatureBaseModels } from "@/lib/signatureCollections";
import SignatureExperience from "./SignatureExperience";

const state = vi.hoisted(() => ({ query: "", push: vi.fn(), values: {} as Record<string, string>, collections: {} as Record<string, { id: string; fields: Record<string, string> }[]> }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(state.query), useRouter: () => ({ push: state.push }) }));
vi.mock("./ModelsHeader", () => ({ default: () => <nav aria-label="Site">OKNO</nav> }));
vi.mock("@/lib/useSiteContent", () => ({ useSiteContentMap: () => state.values, useSiteCollectionsMap: () => state.collections }));
vi.mock("./ForzaExperience", () => ({ default: function ModelExperience({ initialModelSlug, initialPlanFilter, initialDetailsOpen, initialVariantId, onReturnToCollection, onSelectModel, onMediaReady }: {
  models: OknoModel[]; initialModelSlug: string; initialPlanFilter?: string; initialDetailsOpen: boolean; initialVariantId: string | null; onReturnToCollection: () => void; onSelectModel: (slug: string, filter?: string) => void; onMediaReady: () => void;
}) {
  useEffect(() => onMediaReady(), [onMediaReady]);
  return <main data-signature-media-target={initialModelSlug}><h1>{initialModelSlug}</h1><p>{initialDetailsOpen ? "Details open" : "Hero"}</p><p>{initialVariantId}</p><p>Plan filter: {initialPlanFilter}</p><button onClick={onReturnToCollection}>All models</button><button onClick={() => onSelectModel("kray")}>Select Kray</button><button onClick={() => onSelectModel("tengo", "2-bhk")}>Two-bedroom</button></main>;
} }));

beforeEach(() => {
  state.query = "";
  state.push.mockReset();
  state.values = {};
  state.collections = {};
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

describe("Signature collection navigation", () => {
  it("opens on every model together and applies edited image, order and grid visibility", () => {
    state.collections["signature.models"] = [
      { id: "tish", fields: { name: "Tish", gridImage: "/qa/tish-grid.webp", gridImageAlt: "Tish three-quarter exterior" } },
      { id: "forza", fields: { name: "Forza", gridVisibility: "hidden" } },
      { id: "orgo", fields: { name: "Orgo", poster: "/qa/orgo.webp", posterAlt: "Orgo exterior" } },
    ];
    const view = render(<SignatureExperience models={signatureBaseModels} />);
    const collection = screen.getByRole("list", { name: "Signature model collection" });
    expect(within(collection).getAllByRole("link").map(link => link.getAttribute("aria-label"))).toEqual(["Explore Tish", "Explore Orgo"]);
    expect(within(collection).getByAltText("Tish three-quarter exterior").getAttribute("src")).toContain("tish-grid.webp");
    expect(within(collection).getByRole("link", { name: "Explore Tish" })).toHaveAttribute("href", "/models/signature?model=tish");
    expect(view.container.querySelector("video")).toBeNull();
    expect(screen.queryByRole("heading", { name: "forza" })).not.toBeInTheDocument();
  });

  it("uses the complete sourced catalogue by default", () => {
    render(<SignatureExperience models={signatureBaseModels} />);
    const collection = screen.getByRole("list", { name: "Signature model collection" });
    expect(within(collection).getAllByRole("link")).toHaveLength(12);
    for (const name of ["Forza", "Tish", "Orgo", "Kioo", "Krov", "X2", "X3"]) expect(within(collection).getByRole("link", { name: `Explore ${name}` })).toBeInTheDocument();
  });

  it("selects the exact model URL and restores focus after returning to the gallery", () => {
    const view = render(<SignatureExperience models={signatureBaseModels} />);
    fireEvent.click(screen.getByRole("link", { name: "Explore Tish" }));
    expect(state.push).toHaveBeenLastCalledWith("/models/signature?model=tish", { scroll: false });
    expect(screen.getByRole("status", { name: "Opening Tish" })).toBeInTheDocument();
    state.query = "model=tish";
    view.rerender(<SignatureExperience models={signatureBaseModels} />);
    expect(screen.getByRole("heading", { name: "tish" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All models" }));
    expect(state.push).toHaveBeenLastCalledWith("/models/signature", { scroll: false });
    state.query = "";
    view.rerender(<SignatureExperience models={signatureBaseModels} />);
    expect(screen.getByRole("link", { name: "Explore Tish" })).toHaveFocus();
  });

  it("preserves direct Configure-return details and plan links, including grid-hidden models", () => {
    state.query = "model=kray&details=1&variant=1-bhk";
    state.collections["signature.models"] = [{ id: "kray", fields: { name: "Kray", gridVisibility: "hidden" } }];
    render(<SignatureExperience models={signatureBaseModels} />);
    expect(screen.getByRole("heading", { name: "kray" })).toBeInTheDocument();
    expect(screen.getByText("Details open")).toBeInTheDocument();
    expect(screen.getByText("1-bhk")).toBeInTheDocument();
  });

  it("follows browser-style query changes and routes model-switcher selection", () => {
    state.query = "model=forza";
    const view = render(<SignatureExperience models={signatureBaseModels} />);
    const persistentExperience = view.container.querySelector("[data-signature-media-target]");
    fireEvent.click(screen.getByRole("button", { name: "Select Kray" }));
    expect(state.push).toHaveBeenLastCalledWith("/models/signature?model=kray", { scroll: false });
    state.query = "model=kray";
    view.rerender(<SignatureExperience models={signatureBaseModels} />);
    expect(screen.getByRole("heading", { name: "kray" })).toBeInTheDocument();
    expect(view.container.querySelector("[data-signature-media-target]")).toBe(persistentExperience);
    state.query = "model=forza";
    view.rerender(<SignatureExperience models={signatureBaseModels} />);
    expect(screen.getByRole("heading", { name: "forza" })).toBeInTheDocument();
  });

  it("preserves a changed floor-plan filter through URL-controlled model switches and history", () => {
    state.query = "model=forza";
    const view = render(<SignatureExperience models={signatureBaseModels} />);
    fireEvent.click(screen.getByRole("button", { name: "Two-bedroom" }));
    expect(state.push).toHaveBeenLastCalledWith("/models/signature?model=tengo&plan=2-bhk", { scroll: false });
    state.query = "model=tengo&plan=2-bhk";
    view.rerender(<SignatureExperience models={signatureBaseModels} />);
    expect(screen.getByText("Plan filter: 2-bhk")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Select Kray" }));
    expect(state.push).toHaveBeenLastCalledWith("/models/signature?model=kray&plan=2-bhk", { scroll: false });
    state.query = "model=forza";
    view.rerender(<SignatureExperience models={signatureBaseModels} />);
    expect(screen.getByText("Plan filter: all")).toBeInTheDocument();
  });

  it("shows collection recovery for an unknown model and respects empty publication", () => {
    state.query = "model=removed";
    const view = render(<SignatureExperience models={signatureBaseModels} />);
    expect(screen.getByRole("status")).toHaveTextContent("That model is no longer in the collection");
    expect(screen.getByRole("heading", { name: "Signature models" })).toBeInTheDocument();
    state.collections["signature.models"] = [];
    act(() => view.rerender(<SignatureExperience models={signatureBaseModels} />));
    expect(screen.queryByRole("list", { name: "Signature model collection" })).not.toBeInTheDocument();
    expect(screen.getByText(/The collection is being updated/)).toBeInTheDocument();
  });
});
