"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { OknoModel } from "@/data/models";
import { useSiteCollectionsMap, useSiteContentMap } from "@/lib/useSiteContent";
import { resolveSignatureModelRecord, signatureModelDefaults } from "@/lib/signatureCollections";
import ForzaExperience from "./ForzaExperience";
import SignatureGrid, { containModelImage, SignatureFlight, type ModelFlight } from "./SignatureGrid";

function Collection({ onSelect, unavailable = false }: { onSelect?: (flight: ModelFlight) => void; unavailable?: boolean }) {
  const content = useSiteContentMap();
  const collections = useSiteCollectionsMap();
  const models = (collections["signature.models"] ?? signatureModelDefaults)
    .filter(record => record.fields.gridVisibility !== "hidden")
    .map(record => resolveSignatureModelRecord(record, content));
  return <SignatureGrid models={models} title={content["models.signature.grid-title"] || "Signature models"} description={content["models.signature.grid-description"] || "Find the home for your land."} unavailable={unavailable} onSelect={onSelect} />;
}

function LinkedExperience({ models }: { models: OknoModel[] }) {
  const search = useSearchParams();
  const router = useRouter();
  const content = useSiteContentMap();
  const collections = useSiteCollectionsMap();
  const roster = collections["signature.models"] ?? signatureModelDefaults;
  const requestedSlug = search.get("model");
  const requestedPlan = search.get("plan") ?? "all";
  const planFilter = ["studio", "2-bhk", "3-bhk"].includes(requestedPlan) ? requestedPlan : "all";
  const selectedSlug = requestedSlug && roster.some(model => model.id === requestedSlug) ? requestedSlug : null;
  const [flight, setFlight] = useState<ModelFlight | null>(null);
  const [mediaReady, setMediaReady] = useState(false);
  const gridScroll = useRef(0);
  const lastSelected = useRef<string | null>(null);
  const previousSlug = useRef<string | null>(null);
  const mediaReadyCallback = useCallback(() => setMediaReady(true), []);
  const finishFlight = useCallback(() => setFlight(null), []);

  const select = (next: ModelFlight) => {
    gridScroll.current = window.scrollY;
    lastSelected.current = next.slug;
    setMediaReady(false);
    setFlight(next);
    router.push(`/models/signature?model=${encodeURIComponent(next.slug)}`, { scroll: false });
  };
  const selectModel = (slug: string, filter = planFilter) => {
    lastSelected.current = slug;
    setMediaReady(false);
    router.push(`/models/signature?model=${encodeURIComponent(slug)}${filter !== "all" ? `&plan=${encodeURIComponent(filter)}` : ""}`, { scroll: false });
  };
  const returnToCollection = () => {
    const record = roster.find(model => model.id === selectedSlug);
    const frame = document.querySelector<HTMLElement>("[data-signature-media-target]");
    if (record && frame) {
      const resolved = resolveSignatureModelRecord(record, content);
      const image = frame.querySelector<HTMLImageElement>("[data-signature-poster]");
      const width = image?.naturalWidth || 1600;
      const height = image?.naturalHeight || 900;
      setFlight({ slug: record.id, name: resolved.fields.name || record.id, src: resolved.fields.gridImage || resolved.fields.poster, alt: resolved.fields.gridImageAlt || resolved.fields.posterAlt, rect: containModelImage(frame.getBoundingClientRect(), width, height), width, height, direction: "close" });
    }
    router.push("/models/signature", { scroll: false });
  };

  useLayoutEffect(() => {
    if (previousSlug.current === selectedSlug) return;
    if (selectedSlug) {
      window.scrollTo({ top: 0, behavior: "instant" });
      lastSelected.current = selectedSlug;
    } else if (previousSlug.current) {
      window.scrollTo({ top: gridScroll.current, behavior: "instant" });
      const link = [...document.querySelectorAll<HTMLAnchorElement>("[data-signature-model]")].find(element => element.dataset.signatureModel === lastSelected.current);
      (link ?? document.getElementById("signature-collection-title"))?.focus({ preventScroll: true });
    }
    previousSlug.current = selectedSlug;
  }, [selectedSlug]);

  useEffect(() => {
    document.documentElement.removeAttribute("data-model-transition");
    try { sessionStorage.removeItem("okno-model-destination"); } catch {}
  }, []);

  return <>
    {selectedSlug ? <ForzaExperience key={search.toString()} models={models} initialModelSlug={selectedSlug} initialPlanFilter={planFilter} initialDetailsOpen={search.get("details") === "1"} initialVariantId={search.get("variant")} onSelectModel={selectModel} onReturnToCollection={returnToCollection} onMediaReady={mediaReadyCallback} /> : <Collection onSelect={select} unavailable={Boolean(requestedSlug)} />}
    {flight && <SignatureFlight flight={flight} ready={mediaReady} onComplete={finishFlight} />}
  </>;
}

export default function SignatureExperience({ models }: { models: OknoModel[] }) {
  return <Suspense fallback={<Collection />}><LinkedExperience models={models} /></Suspense>;
}
