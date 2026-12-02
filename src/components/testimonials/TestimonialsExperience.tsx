"use client";

import { useEffect, useMemo, useState, type MouseEvent } from "react";
import Header from "@/components/Header/Header";
import { SilkBackground } from "@/components/projects/21st/SilkBackground";
import { SubtleLink } from "@/components/ui/SubtleAction";
import type { ContentItem } from "@/lib/contentCollections";
import { useSiteCollection, useSiteContentMap } from "@/lib/useSiteContent";
import { initialTestimonialItems, testimonialCollectionId, testimonialDisclosureId, testimonialPageDefaults, testimonialsFromItems, testimonialSectionStyle } from "@/lib/testimonialCollections";
import EnvelopeStory from "./EnvelopeStory";
import { useTestimonialMotionPreference } from "./useTestimonialMotionPreference";
import styles from "./TestimonialsExperience.module.css";

const emptyValues: Record<string, string> = {};

export default function TestimonialsExperience({ initialItems = initialTestimonialItems, initialValues = emptyValues }: {
  initialItems?: ContentItem[]; initialValues?: Record<string, string>;
}) {
  const reducedMotion = useTestimonialMotionPreference();
  const [readRequest, setReadRequest] = useState(0);
  const [silkPaused, setSilkPaused] = useState(false);
  const items = useSiteCollection(testimonialCollectionId, initialItems);
  const updates = useSiteContentMap();
  const values = useMemo(() => ({ ...initialValues, ...updates }), [initialValues, updates]);
  const testimonials = useMemo(() => testimonialsFromItems(items), [items]);
  const get = (key: string, fallback: string) => values[`testimonials.${key}`] ?? fallback;
  const showDisclosure = values[testimonialDisclosureId] !== "hidden";

  useEffect(() => {
    let idleTimer: number | undefined;
    let active = false;
    const resume = () => { active = false; setSilkPaused(false); };
    const pauseForReading = () => {
      if (!active) { active = true; setSilkPaused(true); }
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(resume, 500);
    };
    // Keep the last silk frame while foreground paper/text is moving. The
    // existing pause prop suspends drawing without replacing its canvas.
    window.addEventListener("scroll", pauseForReading, { capture: true, passive: true });
    return () => {
      window.clearTimeout(idleTimer);
      window.removeEventListener("scroll", pauseForReading, true);
    };
  }, []);

  const readStories = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    setReadRequest(value => value + 1);
    window.history.replaceState(window.history.state, "", "#testimonial-stories");
  };

  return (
    <>
      <Header tone="dark" />
      <main className={styles.page} data-route="testimonials">
        <div className={styles.silk} aria-hidden="true"><SilkBackground key={reducedMotion ? "still" : "moving"} maxPixels={180_000} fps={12} interactive={false} animated={!reducedMotion} paused={silkPaused && !reducedMotion} /></div>
        <EnvelopeStory key={reducedMotion ? "still" : "moving"} testimonials={testimonials} readRequest={readRequest} reviewStyle={testimonialSectionStyle(values, "reviews")}>
          <div className={styles.intro} data-envelope-intro data-type-section="testimonials.introduction" style={testimonialSectionStyle(values, "introduction")}>
            <h1 id="testimonials-title" className={styles.title} data-type-field="testimonials.heading">{get("heading", testimonialPageDefaults.heading)}</h1>
            <p className={styles.description} data-type-field="testimonials.introduction">{get("introduction", testimonialPageDefaults.introduction)}</p>
          </div>
          <div className={styles.heroFoot} data-envelope-footer>
            {showDisclosure && <p className={styles.disclosure} data-type-section="testimonials.disclosure" data-type-field="testimonials.disclosure.copy" style={testimonialSectionStyle(values, "disclosure")}>{get("disclosure.copy", testimonialPageDefaults.disclosure)}</p>}
            <a className={styles.readLink} href="#testimonial-stories" onClick={readStories} data-type-field="testimonials.read-label">{get("read-label", "Read the stories")} <span aria-hidden="true">↓</span></a>
          </div>
        </EnvelopeStory>
        <section className={styles.close} aria-labelledby="testimonials-close" data-type-section="testimonials.closing" style={testimonialSectionStyle(values, "closing")}>
          <h2 id="testimonials-close" data-type-field="testimonials.closing.heading">{get("closing.heading", testimonialPageDefaults.closingHeading)}</h2>
          <div className={styles.closeDetails}>
            <p data-type-field="testimonials.closing.body">{get("closing.body", testimonialPageDefaults.closingBody)}</p>
            <div className={styles.closeLinks}>
              <SubtleLink href="/enquiry" distance={0} data-type-field="testimonials.closing.enquiry-label">{get("closing.enquiry-label", testimonialPageDefaults.enquiryLabel)}</SubtleLink>
              <SubtleLink href="/models" distance={0} data-type-field="testimonials.closing.models-label">{get("closing.models-label", testimonialPageDefaults.modelsLabel)}</SubtleLink>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
