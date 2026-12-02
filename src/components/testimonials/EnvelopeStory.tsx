"use client";

import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { Testimonial } from "@/lib/testimonialCollections";
import TestimonialPostcard, { activeDeckIndex, type PostcardPose } from "./TestimonialPostcard";
import { useTestimonialMotionPreference, useTestimonialPhoneLayout } from "./useTestimonialMotionPreference";
import styles from "./EnvelopeStory.module.css";

type Direction = "previous" | "next" | "first" | "last";
const clamp = (value: number, max = 1) => Math.max(0, Math.min(max, value));

/* Hinged flap/pocket from cathedral's 21st envelope47140. A single document
 * distance spring carries the same postcards through extraction, flip and
 * deck reading; reversing the document always reverses that journey. */
export default function EnvelopeStory({ testimonials, children, reviewStyle, readRequest = 0 }: {
  testimonials: Testimonial[]; children?: ReactNode; reviewStyle?: CSSProperties; readRequest?: number;
}) {
  const target = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const envelope = useRef<HTMLDivElement>(null);
  const activeRef = useRef(0);
  const requestedIndex = useRef<number | undefined>(undefined);
  const consumedRead = useRef(0);
  const hashHandled = useRef(false);
  const reducedMotion = useTestimonialMotionPreference();
  const phone = useTestimonialPhoneLayout();
  const documentReading = reducedMotion;
  const [travel, setTravel] = useState({ reveal: 2400, reading: 0, step: 800, cardHeight: 360, cardWidth: 340, edgeInset: 20, sideSpace: 20 });
  const [activeIndex, setActiveIndex] = useState(0);
  const [settled, setSettled] = useState(false);
  const settledRef = useRef(false);
  const [poses, setPoses] = useState<PostcardPose[]>([]);
  const { scrollYProgress } = useScroll({ target, offset: ["start start", "end end"] });
  const rawDistance = useMotionValue(0);
  // Keep the long narrative travel, but follow input without a second of tail.
  const visualDistance = useSpring(rawDistance, { stiffness: 200, damping: 26, mass: .8, restDelta: .1 });
  const progress = useTransform(visualDistance, value => clamp(value / Math.max(1, travel.reveal)));
  const deckClock = useTransform(visualDistance, value => clamp((value - travel.reveal) / Math.max(1, travel.step), Math.max(0, testimonials.length - 1)));
  const reading = reducedMotion || settled;

  useMotionValueEvent(scrollYProgress, "change", value => {
    if (!reducedMotion) rawDistance.set(value * (travel.reveal + travel.reading));
  });
  useMotionValueEvent(progress, "change", value => {
    const next = value >= .995;
    if (next === settledRef.current) return;
    settledRef.current = next;
    setSettled(next);
  });

  useMotionValueEvent(deckClock, "change", value => {
    const next = activeDeckIndex(value, testimonials.length);
    if (requestedIndex.current === next) requestedIndex.current = undefined;
    if (next === activeRef.current) return;
    const previous = rail.current?.querySelector<HTMLElement>(`[data-review-index="${activeRef.current}"]`);
    if (previous?.contains(document.activeElement)) rail.current?.focus({ preventScroll: true });
    activeRef.current = next;
    setActiveIndex(next);
  });

  useEffect(() => {
    const root = target.current;
    const stage = root?.querySelector<HTMLElement>("[data-envelope-stage]");
    const footer = root?.querySelector<HTMLElement>("[data-envelope-footer]");
    const intro = root?.querySelector<HTMLElement>("[data-envelope-intro]");
    if (!root || !stage || !footer || !band.current || !envelope.current) return;
    let disposed = false;
    const measure = () => {
      const currentBand = band.current;
      const currentEnvelope = envelope.current;
      // A queued ResizeObserver delivery can outlive ref detachment or cleanup.
      if (disposed || !root.isConnected || !stage.isConnected || !footer.isConnected || !currentBand?.isConnected || !currentEnvelope?.isConnected) return;
      const stageBox = stage.getBoundingClientRect();
      const footerBottom = Number.parseFloat(window.getComputedStyle(footer).bottom) || 0;
      const introBottom = intro ? intro.getBoundingClientRect().bottom - stageBox.top : 230;
      root.style.setProperty("--envelope-footer-bottom", `${footerBottom}px`);
      root.style.setProperty("--envelope-footer-clearance", `${footer.getBoundingClientRect().height + footerBottom + 18}px`);
      root.style.setProperty("--envelope-intro-clearance", `${introBottom + 12}px`);
      root.style.setProperty("--envelope-stage-height", `${stageBox.height}px`);
      const area = currentBand.getBoundingClientRect();
      root.style.setProperty("--postcard-area-height", `${Math.max(120, area.height)}px`);
      const cardHeight = Math.max(0, Math.min(520, area.height - (area.height < 180 ? 16 : phone ? 28 : 40)));
      const cardWidth = Math.max(0, Math.min(area.width - (area.height < 180 ? 36 : phone ? 32 : 48), area.height < 180 ? 460 : phone ? 350 : cardHeight < 410 ? cardHeight * 1.3 : 560));
      const edgeInset = Math.max(0, (area.height - cardHeight) / 2);
      const sideSpace = Math.max(0, (area.width - cardWidth) / 2);
      root.style.setProperty("--postcard-deck-height", `${cardHeight}px`);
      root.style.setProperty("--postcard-deck-width", `${cardWidth}px`);
      const pocket = currentEnvelope.getBoundingClientRect();
      const cards = rail.current?.querySelectorAll<HTMLElement>("[data-testimonial-card]");
      const next = Array.from(cards ?? []).slice(0, 3).map((card, index) => {
        const width = card.offsetWidth || 280;
        // Opening stationery is bounded independently of a long reading reverse.
        const faceHeight = cardHeight;
        const angle = 8 * Math.PI / 180;
        const rotatedHeight = faceHeight * Math.cos(angle) + width * Math.sin(angle);

        const startScale = Math.min(.85, pocket.width * .68 / width, pocket.height * .84 / Math.max(1, cardHeight));
        const fanScale = Math.max(.10, Math.min(.88, area.width * .43 / width, Math.max(0, area.height - 32) / rotatedHeight));
        const spread = Math.max(0, Math.min(width * fanScale * .55, (area.width - width * fanScale) / 2 - 16));
        const side = testimonials.length === 1 ? 0 : testimonials.length === 2 ? index * 2 - 1 : index - 1;
        const baseX = (track.current?.offsetLeft ?? 0) + card.offsetLeft + width / 2;
        const baseY = (track.current?.offsetTop ?? 0) + card.offsetTop;
        return {
          startX: pocket.left - area.left + pocket.width / 2 - baseX,
          startY: pocket.top - area.top + 8 - baseY,
          startScale,
          fanX: area.width / 2 + side * spread - baseX,
          fanY: area.height / 2 + (side === 0 ? -4 : 5) - faceHeight * fanScale / 2 - baseY,
          fanScale,
        };
      });
      setPoses(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
      const reveal = Math.max(1600, window.innerHeight * (phone ? 2.6 : 3));
      const step = phone ? Math.max(800, window.innerHeight * 1.05) : Math.max(650, window.innerHeight * .9);
      const readingTravel = !reducedMotion ? testimonials.length * step : 0;
      root.style.setProperty("--envelope-reveal-travel", `${reveal}px`);
      root.style.setProperty("--envelope-reading-travel", `${readingTravel}px`);
      root.style.setProperty("--envelope-review-step", `${step}px`);
      setTravel(previous => previous.reveal === reveal && previous.reading === readingTravel && previous.step === step && previous.cardHeight === cardHeight && previous.cardWidth === cardWidth && previous.edgeInset === edgeInset && previous.sideSpace === sideSpace ? previous : { reveal, reading: readingTravel, step, cardHeight, cardWidth, edgeInset, sideSpace });
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(stage); observer?.observe(footer);
    if (intro) observer?.observe(intro);
    if (track.current) observer?.observe(track.current);
    rail.current?.querySelectorAll<HTMLElement>("[data-testimonial-card]").forEach(card => observer?.observe(card));
    window.addEventListener("resize", measure);
    return () => { disposed = true; observer?.disconnect(); window.removeEventListener("resize", measure); };
  }, [testimonials, reducedMotion, phone]);

  useEffect(() => {
    if (reducedMotion) return;
    const frame = window.requestAnimationFrame(() => {
      const root = target.current;
      if (!root) return;
      const distance = clamp(-root.getBoundingClientRect().top, travel.reveal + travel.reading);
      rawDistance.jump(distance); visualDistance.jump(distance);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [travel, reducedMotion, rawDistance, visualDistance]);

  const navigateToIndex = useCallback((index: number) => {
    const root = target.current;
    if (!root) return;
    const bounded = Math.max(0, Math.min(Math.max(0, testimonials.length - 1), index));
    requestedIndex.current = bounded;
    if (reducedMotion || !testimonials.length) rail.current?.querySelectorAll<HTMLElement>("[data-testimonial-card]")[bounded]?.scrollIntoView({ behavior: "instant", block: "start" });
    else window.scrollTo({ top: window.scrollY + root.getBoundingClientRect().top + travel.reveal + bounded * travel.step, behavior: "smooth" });
  }, [reducedMotion, travel.reveal, travel.step, testimonials.length]);
  const navigateToReading = useCallback(() => navigateToIndex(0), [navigateToIndex]);
  useEffect(() => {
    if (!readRequest || consumedRead.current === readRequest) return;
    consumedRead.current = readRequest;
    navigateToReading();
    rail.current?.focus({ preventScroll: true });
  }, [readRequest, navigateToReading]);
  useEffect(() => {
    if (hashHandled.current) return;
    const frame = window.requestAnimationFrame(() => {
      hashHandled.current = true;
      if (window.location.hash === "#testimonial-stories") navigateToReading();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [navigateToReading]);

  const move = (direction: Direction) => {
    const index = direction === "first" ? 0 : direction === "last" ? testimonials.length - 1 : (requestedIndex.current ?? activeIndex) + (direction === "next" ? 1 : -1);
    navigateToIndex(index);
  };
  useEffect(() => {
    const resetIntent = () => { requestedIndex.current = undefined; };
    window.addEventListener("wheel", resetIntent, { passive: true });
    window.addEventListener("touchstart", resetIntent, { passive: true });
    return () => { window.removeEventListener("wheel", resetIntent); window.removeEventListener("touchstart", resetIntent); };
  }, []);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const next = Math.min(activeRef.current, Math.max(0, testimonials.length - 1));
      activeRef.current = next;
      setActiveIndex(next);
      if (requestedIndex.current !== undefined) requestedIndex.current = Math.min(requestedIndex.current, Math.max(0, testimonials.length - 1));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [testimonials.length]);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (reducedMotion || event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = ({ ArrowLeft: "previous", ArrowRight: "next", Home: "first", End: "last" } as const)[event.key as "ArrowLeft" | "ArrowRight" | "Home" | "End"];
    if (direction) { event.preventDefault(); move(direction); }
  };

  const flap = useTransform(progress, [0, .10, .28, 1], [0, 0, -178, -178]);
  const flapLayer = useTransform(progress, value => value < .20 ? 6 : 1);
  const flapContact = useTransform(progress, [0, .10, .28, 1], [.24, .24, 0, 0]);
  const seal = useTransform(progress, [0, .10, .17, 1], [1, 1, 0, 0]);
  const envelopeOpacity = useTransform(progress, [0, .46, .58, 1], [1, 1, 0, 0]);
  const envelopeY = useTransform(progress, [0, .46, .58, 1], [0, 0, 90, 90]);
  const cards = <ul ref={track} className={styles.track} data-type-section="testimonials.reviews" style={reviewStyle}>{testimonials.map((testimonial, index) => <TestimonialPostcard key={testimonial.id} testimonial={testimonial} index={index} total={testimonials.length} pose={poses[index]} progress={progress} deckClock={deckClock} still={reducedMotion} reading={reading} active={reducedMotion || index === activeIndex} cardHeight={travel.cardHeight} cardWidth={travel.cardWidth} edgeInset={travel.edgeInset} sideSpace={travel.sideSpace} />)}</ul>;
  return (
    <div ref={target} className={styles.sequence} data-envelope-story data-reduced-motion={String(reducedMotion)} data-document-reading={String(documentReading)} data-phone={String(phone)} data-active-review={activeIndex} data-reading={String(reading)} data-empty={!testimonials.length || undefined}>
      <section className={styles.stage} data-envelope-stage aria-labelledby="testimonials-title">
        {children}
        <div className={styles.controls} aria-label="Testimonial controls">
          <button type="button" aria-label="Previous testimonial" aria-controls="testimonial-stories" disabled={!testimonials.length || activeIndex === 0} onClick={() => move("previous")}><ArrowLeft size={20} strokeWidth={1.5} aria-hidden="true" /></button>
          <button type="button" aria-label="Next testimonial" aria-controls="testimonial-stories" disabled={testimonials.length < 2 || activeIndex >= testimonials.length - 1} onClick={() => move("next")}><ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" /></button>
        </div>
        <div ref={band} className={styles.artBand} data-postcard-area>
          <div ref={envelope} className={styles.envelopeAnchor} aria-hidden="true">
            {reducedMotion ? <><div data-envelope-flap style={{ transform: "rotateX(-178deg)" }} /><div data-envelope-seal style={{ opacity: 0 }} /></> : <>
              <motion.div className={styles.baseLayer} style={{ opacity: envelopeOpacity, y: envelopeY }}><div className={styles.paperEdge} /><div className={styles.back}><div className={styles.liner} /></div></motion.div>
              <motion.div className={styles.flapLayer} style={{ zIndex: flapLayer, opacity: envelopeOpacity, y: envelopeY }}><motion.div className={styles.flapContact} style={{ opacity: flapContact }} /><motion.div className={styles.flap} data-envelope-flap style={{ rotateX: flap }}><div className={`${styles.flapFace} ${styles.flapFront}`} /><div className={`${styles.flapFace} ${styles.flapInside}`} /></motion.div></motion.div>
              <motion.div className={styles.frontLayer} style={{ opacity: envelopeOpacity, y: envelopeY }}><div className={styles.left} /><div className={styles.right} /><div className={styles.pocketShadow} /><div className={styles.pocket} /></motion.div>
              <motion.div className={styles.seal} data-envelope-seal style={{ opacity: seal }} />
            </>}
          </div>
          <div id="testimonial-stories" ref={rail} className={styles.rail} role="region" aria-label="Testimonial stories" aria-roledescription={reducedMotion ? undefined : "carousel"} aria-describedby="testimonial-reading-help" tabIndex={0} onKeyDown={onKeyDown} onFocus={() => { if (!reading) navigateToReading(); }}>
            <p id="testimonial-reading-help" className={styles.screenReaderOnly}>{reducedMotion ? "Scroll down the page to read every postcard." : "Scroll down the page to read each stacked postcard. Previous and Next, or Left and Right arrow keys, move between stories. Home returns to the first story and End reaches the last. Scroll upward to rebuild the stack and return through the opening."}</p>
            {!testimonials.length ? <p className={styles.empty}>Stories will appear here when they are ready to share.</p> : reducedMotion ? cards : <div className={styles.trackMotion}>{cards}</div>}
          </div>
        </div>
      </section>
    </div>
  );
}
