/*
 * Measured thumbnail-to-view transform adapted from Kokonut UI Lightbox Grid,
 * 21st.dev demo 39859 / component 22767, by kokonutd / Dorian Baffier.
 * https://21st.dev/@kokonutd/components/kokonut-lightbox-grid
 *
 * MIT License — Copyright (c) 2025 kokonutUI
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import type { ContentItem } from "@/lib/contentCollections";
import { pageImageLoader } from "@/lib/pageImageLoader";
import ModelsHeader from "./ModelsHeader";
import { usePageBackground } from "@/components/PageBackground/PageBackground";
import styles from "./SignatureGrid.module.css";

type Rect = { left: number; top: number; width: number; height: number };
export type ModelFlight = {
  slug: string; name: string; src: string; alt: string; rect: Rect;
  width: number; height: number; direction: "open" | "close";
};

export function containModelImage(box: Rect, width: number, height: number): Rect {
  const ratio = Math.min(box.width / width, box.height / height);
  const fittedWidth = width * ratio;
  const fittedHeight = height * ratio;
  return { left: box.left + (box.width - fittedWidth) / 2, top: box.top + (box.height - fittedHeight) / 2, width: fittedWidth, height: fittedHeight };
}

function thumbnailFrame(open: Rect, thumb: Rect, width: number, height: number) {
  const imageRatio = width / height;
  const thumbRatio = thumb.width / thumb.height;
  const coverWidth = imageRatio > thumbRatio ? thumb.height * imageRatio : thumb.width;
  const scale = coverWidth / open.width;
  const insetX = Math.max(0, (open.width - thumb.width / scale) / 2);
  const insetY = Math.max(0, (open.height - thumb.height / scale) / 2);
  return {
    x: thumb.left + thumb.width / 2 - (open.left + open.width / 2),
    y: thumb.top + thumb.height / 2 - (open.top + open.height / 2),
    scale,
    clip: `inset(${insetY}px ${insetX}px ${insetY}px ${insetX}px round 0px)`,
  };
}

// Expanding circle and arrow CTA adapted from Shatlyk1011 Motion Button, 21st.dev demo10384/component7086.
function ModelTile({ model, index, onSelect }: { model: ContentItem; index: number; onSelect?: (flight: ModelFlight) => void }) {
  const [failed, setFailed] = useState(false);
  const src = model.fields.gridImage || model.fields.poster;
  const name = model.fields.name || model.id;
  const alt = model.fields.gridImageAlt || model.fields.posterAlt || `${name} exterior`;
  const select = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!onSelect || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const frame = event.currentTarget.querySelector<HTMLElement>("[data-signature-grid-image]")!;
    const image = frame.querySelector("img");
    const width = image?.naturalWidth || 1600;
    const height = image?.naturalHeight || 900;
    onSelect({ slug: model.id, name, src: failed ? "" : src, alt, rect: containModelImage(frame.getBoundingClientRect(), width, height), width, height, direction: "open" });
  };
  return <li className={styles.item}>
    <Link href={`/models/signature?model=${encodeURIComponent(model.id)}`} className={styles.model} data-signature-model={model.id} aria-label={`Explore ${name}`} onClick={select} scroll={false}>
      <span className={styles.imageFrame} data-signature-grid-image={model.id}>
        {src && !failed ? <Image loader={pageImageLoader} src={src} alt={alt} fill sizes="(max-width: 700px) 48vw, (max-width: 1000px) 46vw, 31vw" priority={index < 3} className={styles.image} onError={() => setFailed(true)} /> : <span className={styles.missingImage}>{name}<span>View model</span></span>}
      </span>
      <span className={styles.caption}><span>{name}</span>
        <span className={styles.tileAction} aria-hidden="true">
          <span className={styles.actionCircle} />
          <span className={styles.actionIcon}><ArrowRight size={16} strokeWidth={1.7} /></span>
          <span className={styles.actionText}>Explore</span>
        </span>
      </span>
    </Link>
  </li>;
}

export default function SignatureGrid({ models, title = "Signature models", description = "Find the home for your land.", unavailable = false, onSelect }: {
  models: ContentItem[]; title?: string; description?: string; unavailable?: boolean; onSelect?: (flight: ModelFlight) => void;
}) {
  const background = usePageBackground();
  return <main className={styles.page} data-signature-grid>
    <ModelsHeader tone={background === "paper" ? "light" : "dark"} currentHref="/models" />
    <section className={styles.collection} aria-labelledby="signature-collection-title">
      <div className={styles.heading}><h1 id="signature-collection-title" tabIndex={-1}>{title}</h1><p>{description}</p></div>
      {unavailable && <p className={styles.notice} role="status">That model is no longer in the collection. Choose a home below.</p>}
      {models.length ? <ul className={styles.grid} aria-label="Signature model collection">{models.map((model, index) => <ModelTile key={`${model.id}:${model.fields.gridImage || model.fields.poster}`} model={model} index={index} onSelect={onSelect} />)}</ul> : <p className={styles.notice} role="status">The collection is being updated. Please check back soon.</p>}
      <Link className={styles.enquire} href="/enquiry?intent=home">Talk to us about your land<ArrowUpRight size={17} aria-hidden="true" /></Link>
    </section>
  </main>;
}

/** The source's measured image flight ends at the actual model media stage. */
export function SignatureFlight({ flight, ready, onComplete }: { flight: ModelFlight; ready: boolean; onComplete: () => void }) {
  const [rect, setRect] = useState<Rect>(flight.rect);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const clip = useMotionValue("inset(0px 0px 0px 0px round 0px)");
  const fade = useMotionValue(flight.direction === "open" ? 0 : 1);
  const alpha = useMotionValue(1);
  const reduceMotion = useReducedMotion();
  const completeRef = useRef(onComplete);
  const readyRef = useRef(ready);
  useEffect(() => { completeRef.current = onComplete; readyRef.current = ready; }, [onComplete, ready]);

  useEffect(() => {
    let disposed = false;
    let done = false;
    let finishTimer: number | undefined;
    const controls: { stop: () => void }[] = [];
    const finish = () => {
      if (disposed || done) return;
      done = true;
      controls.push(animate(alpha, 0, { duration: reduceMotion ? 0 : .18 }));
      controls.push(animate(fade, 0, { duration: reduceMotion ? 0 : .18 }));
      finishTimer = window.setTimeout(() => { if (!disposed) completeRef.current(); }, reduceMotion ? 0 : 180);
    };
    const failSafe = window.setTimeout(finish, 2400);
    const frame = requestAnimationFrame(() => {
      const target = flight.direction === "open"
        ? document.querySelector<HTMLElement>("[data-signature-media-target]")
        : [...document.querySelectorAll<HTMLElement>("[data-signature-grid-image]")].find(element => element.dataset.signatureGridImage === flight.slug);
      if (!target || !flight.src || reduceMotion) { finish(); return; }
      const box = target.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) { finish(); return; }
      const destination = containModelImage(box, flight.width, flight.height);
      const open = flight.direction === "open" ? destination : flight.rect;
      const thumb = flight.direction === "open" ? flight.rect : destination;
      const from = thumbnailFrame(open, thumb, flight.width, flight.height);
      setRect(open);
      const closing = flight.direction === "close";
      x.set(closing ? 0 : from.x);
      y.set(closing ? 0 : from.y);
      scale.set(closing ? 1 : from.scale);
      clip.set(closing ? "inset(0px 0px 0px 0px round 0px)" : from.clip);
      const spring = { type: "spring", duration: closing ? .42 : .5, bounce: closing ? .08 : .12 } as const;
      controls.push(animate(x, closing ? from.x : 0, spring));
      controls.push(animate(y, closing ? from.y : 0, spring));
      controls.push(animate(scale, closing ? from.scale : 1, spring));
      controls.push(animate(clip, closing ? from.clip : "inset(0px 0px 0px 0px round 0px)", spring));
      controls.push(animate(fade, closing ? 0 : 1, { duration: .3, ease: [.23, 1, .32, 1] }));
      const checkReady = () => {
        if (disposed || done) return;
        if (closing || readyRef.current) finish();
        else finishTimer = window.setTimeout(checkReady, 80);
      };
      finishTimer = window.setTimeout(checkReady, closing ? 440 : 540);
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(failSafe);
      if (finishTimer !== undefined) window.clearTimeout(finishTimer);
      controls.forEach(control => control.stop());
    };
  }, [flight, x, y, scale, clip, fade, alpha, reduceMotion]);

  return createPortal(<div className={styles.flight} role="status" aria-label={`${flight.direction === "open" ? "Opening" : "Returning from"} ${flight.name}`}>
    <motion.div className={styles.flightBackdrop} style={{ opacity: fade }} />
    {flight.src && <motion.div className={styles.flightImage} style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height, x, y, scale, clipPath: clip, opacity: alpha }}>
      <Image loader={pageImageLoader} src={flight.src} alt="" fill sizes="100vw" priority className={styles.flightPhoto} />
    </motion.div>}
  </div>, document.body);
}
