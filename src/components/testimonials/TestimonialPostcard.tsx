"use client";

import Image from "next/image";
import { motion, useTransform, type MotionValue } from "framer-motion";
import type { Testimonial } from "@/lib/testimonialCollections";
import styles from "./TestimonialPostcard.module.css";

export type PostcardPose = { startX: number; startY: number; startScale: number; fanX: number; fanY: number; fanScale: number };
const restingPose: PostcardPose = { startX: 0, startY: 0, startScale: .5, fanX: 0, fanY: 0, fanScale: .7 };
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };

const handoff = .775;

/** The accessibility handoff and visual z handoff share the same paper turn. */
export function activeDeckIndex(clock: number, total: number) {
  const last = Math.max(0, total - 1);
  const current = Math.min(last, Math.floor(clock));
  return Math.min(last, current + (clock - current >= handoff ? 1 : 0));
}

export function deckPose(clock: number, index: number, total: number, height: number, width = 340, edgeInset = 20, sideSpace = 20) {
  const current = Math.min(Math.max(0, total - 1), Math.floor(clock));
  const peel = current === total - 1 ? 0 : ease((clock - current - .55) / .45);
  const relative = total ? (index - current + total) % total : 0;
  const returningSheet = relative === 0 && peel >= .5;
  const reseat = returningSheet ? ease((peel - .5) * 2) : 0;
  const depth = relative === 0 ? (total - 1) * reseat : Math.max(0, relative - peel);
  const boundedDepth = Math.min(depth, 3);
  const side = index % 2 ? 1 : -1;
  const baseScale = 1 - boundedDepth * .022;
  const scaleLoss = .16 * clamp((width * .3 - sideSpace) / Math.max(1, width * .2));
  const spreadStep = Math.min(64, Math.max(0, sideSpace) * .52 / 3);
  const backX = side * boundedDepth * spreadStep;
  const outbound = Math.min(width * .45, Math.max(0, sideSpace + width * scaleLoss / 2 - 8));
  // Spend only the measured clear margin on visible edges, rotation and shadow.
  const edgeBudget = Math.max(0, edgeInset - 5);
  const angle = Math.min(.3, Math.asin(Math.min(1, edgeBudget * .35 / Math.max(1, width / 2))) * 180 / Math.PI / 3);
  const corner = width / 2 * Math.sin(angle * 3 * Math.PI / 180);
  const peek = Math.max(0, Math.min(3, (edgeBudget - corner) / 3));
  const offset = height * .022 + peek;
  const turning = relative === 0 && peel > 0;
  const bend = turning ? peel < .5 ? ease(peel * 2) : 1 - reseat : 0;
  const arc = !turning ? 0 : returningSheet ? 1 - reseat : ease(peel / .45);
  // Keep the physical center level while a narrow viewport borrows side space
  // through a small uniform depth shrink, never an anisotropic paper stretch.
  const arcX = !turning ? backX : returningSheet ? outbound * (1 - reseat) + backX * reseat : outbound * arc;
  const contact = clamp(depth / .8);
  const contactOpacity = .8 + .2 * contact - .65 * bend * (1 - contact);
  const liftOpacity = (1 - contact) * (.65 + .35 * bend);
  return {
    x: arcX,
    y: boundedDepth * offset + height * baseScale * scaleLoss * arc / 2,
    scale: baseScale * (1 - scaleLoss * arc),
    rotate: side * boundedDepth * angle,
    tilt: -88 * bend,
    opacity: 1 - ease((depth - 3) / .6),
    z: returningSheet ? 0 : total - relative,
    contactOpacity,
    liftOpacity,
  };
}

export default function TestimonialPostcard({ testimonial, index, total, pose = restingPose, progress, deckClock, still, reading, active, cardHeight, cardWidth, edgeInset, sideSpace = 20 }: {
  testimonial: Testimonial; index: number; total: number; pose?: PostcardPose;
  progress: MotionValue<number>; deckClock: MotionValue<number>; still: boolean;
  reading: boolean; active: boolean; cardHeight: number; cardWidth: number; edgeInset: number; sideSpace?: number;
}) {
  const openingCard = index < 3;
  const extractionStart = .18 + index * .025;
  const fanArrival = .44 + index * .02;
  const end = deckPose(0, index, total, cardHeight, cardWidth, edgeInset, sideSpace);
  const openingX = useTransform(progress, [0, extractionStart, fanArrival, .60, .78, .96, 1], [pose.startX, pose.startX, pose.fanX, pose.fanX, pose.fanX, end.x, end.x]);
  const openingY = useTransform(progress, [0, extractionStart, fanArrival, .60, .78, .96, 1], [pose.startY, pose.startY, pose.fanY, pose.fanY, pose.fanY, end.y, end.y]);
  const openingScale = useTransform(progress, [0, extractionStart, fanArrival, .78, .96, 1], [pose.startScale, pose.startScale, pose.fanScale, pose.fanScale, end.scale, end.scale]);
  const openingRotate = useTransform(progress, [0, extractionStart, fanArrival, .60, .78, .96, 1], [index - 1, index - 1, [-7, 2, 8][index % 3], [-7, 2, 8][index % 3], [-7, 2, 8][index % 3], end.rotate, end.rotate]);
  const turn = useTransform(progress, [0, .58 + index * .015, .80 + index * .015, 1], [0, 0, 180, 180]);
  const openingOpacity = useTransform(progress, openingCard ? [0, .19, .24, 1] : [0, .84, .96, 1], [0, 0, end.opacity, end.opacity]);
  const deck = useTransform(deckClock, value => deckPose(value, index, total, cardHeight, cardWidth, edgeInset, sideSpace));
  // useComputed collects dependencies during render. Read every input before
  // selecting a phase so a completed Read transition still follows deck motion.
  const frame = useTransform(() => {
    const phase = progress.get();
    const stack = deck.get();
    const faceAngle = turn.get();
    const opening = {
      x: openingX.get(), y: openingY.get(), scale: openingScale.get(),
      rotate: openingRotate.get(), opacity: openingOpacity.get(),
    };
    const extracting = phase < .999 && openingCard;
    return {
      x: extracting ? opening.x : stack.x,
      y: extracting ? opening.y : stack.y,
      scale: extracting ? opening.scale : stack.scale,
      rotate: extracting ? opening.rotate : stack.rotate,
      opacity: phase < .999 ? opening.opacity : stack.opacity,
      cornerAngle: phase < .999 ? 0 : -stack.tilt,
      faceAngle: openingCard ? faceAngle : 180,
      z: stack.z,
      contactOpacity: stack.contactOpacity,
      liftOpacity: stack.liftOpacity,
    };
  });
  const x = useTransform(frame, value => value.x);
  const y = useTransform(frame, value => value.y);
  const scale = useTransform(frame, value => value.scale);
  const rotate = useTransform(frame, value => value.rotate);
  const opacity = useTransform(frame, value => value.opacity);
  const cornerTransform = useTransform(frame, value => `rotate3d(${cardWidth}, ${cardHeight}, 0, ${value.cornerAngle}deg)`);
  const faceAngle = useTransform(frame, value => value.faceAngle);
  const contactOpacity = useTransform(frame, value => value.contactOpacity);
  const liftOpacity = useTransform(frame, value => value.liftOpacity);
  const creaseOpacity = useTransform(frame, value => value.cornerAngle / 88 * .28);
  const cornerOpacity = useTransform(frame, value => .28 + value.cornerAngle / 88 * .5);
  const z = useTransform(frame, value => value.z);
  const faces = <>
    <div className={styles.front} data-postcard-front aria-hidden="true"><p className={styles.place}>{testimonial.location[0]}</p><p className={styles.frontQuote}>{testimonial.quote}</p><p className={styles.frontName}>{testimonial.name}</p></div>
    <figure className={styles.back} data-postcard-back>
      {testimonial.image.src && <div className={styles.photo}><Image src={testimonial.image.src} alt={testimonial.image.alt} fill sizes="(max-width: 700px) 88vw, 560px" loading={index < 3 ? "eager" : "lazy"} /></div>}
      <div className={styles.story} role="group" aria-label={testimonial.name ? `Testimonial from ${testimonial.name}` : "Testimonial"} tabIndex={!still && active ? 0 : -1}>
        <blockquote>{testimonial.quote && `“${testimonial.quote}”`}</blockquote>
        <figcaption className={styles.address}><div><p className={styles.name}>{testimonial.name}</p><p className={styles.location}>{testimonial.location.filter(Boolean).join(", ")}</p></div></figcaption>
      </div>
      {!still && <motion.svg className={styles.crease} data-paper-crease viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style={{ opacity: creaseOpacity }}>
        <path d="M0 0L100 100" fill="none" stroke="#32432a" strokeWidth="1.3" vectorEffect="non-scaling-stroke" />
        <path d="M.3 0L100 99.7" fill="none" stroke="#ffffed" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </motion.svg>}
      {still ? <span className={styles.foldedCorner} aria-hidden="true" /> : <motion.span className={styles.foldedCorner} aria-hidden="true" style={{ opacity: cornerOpacity }} />}
    </figure>
  </>;
  return (
    <li className={styles.slot} data-testimonial-card="original" data-review-id={testimonial.id} data-review-index={index} data-active={String(active)} data-document-reading={String(still)} data-compact={String(!still && cardHeight < 320)} data-medium={String(!still && cardHeight >= 320 && cardHeight < 410)} data-tight={String(!still && cardHeight < 180)} data-small={String(!still && cardHeight < 250)} aria-hidden={!still && !active ? true : undefined} inert={!still && !active ? true : undefined}>
      {still ? (
        <div className={styles.card} data-postcard-turn data-static="true" data-reading="true" style={{ transform: "none", transformOrigin: "50% 0", opacity: 1 }}>
          <div className={styles.cornerHinge} data-paper-corner-hinge style={{ transform: "none", transformOrigin: "100% 100%" }}>
            <div className={styles.faceTurn} data-postcard-face-turn style={{ transform: "none", transformOrigin: "50% 0" }}>{faces}</div>
          </div>
        </div>
      ) : (
        <motion.div className={styles.card} data-postcard-turn data-reading={reading} style={{ x, y, scale, rotate, zIndex: z, opacity, transformOrigin: "50% 0" }}>
          <motion.div className={styles.cornerHinge} data-paper-corner-hinge style={{ transform: cornerTransform, transformOrigin: "100% 100%" }}>
            <motion.div className={styles.faceTurn} data-postcard-face-turn style={{ rotateY: faceAngle, transformOrigin: "50% 0" }}>
              <motion.span className={`${styles.shadowPlane} ${styles.contactShadow}`} aria-hidden="true" style={{ opacity: contactOpacity }} />
              <motion.span className={`${styles.shadowPlane} ${styles.liftShadow}`} aria-hidden="true" style={{ opacity: liftOpacity }} />
              {faces}
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </li>
  );
}
