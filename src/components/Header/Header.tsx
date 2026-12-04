"use client";

// Shared composition of the approved Models/Projects navigation:
// Centered Nav Header (21220), Liquid Morph Floating Menu (16369),
// and Magnetic Button (1507). Original bundles are archived in docs/21st-source/.
import Link from "next/link";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { isSiteNavigationActive, siteNavigationItems } from "@/data/siteNavigation";
import { MagneticLink } from "@/components/projects/21st/Magnetic";
import { SubtleLink } from "@/components/ui/SubtleAction";
import OknoLogo from "@/components/Brand/OknoLogo";
import { useSiteContentMap } from "@/lib/useSiteContent";
import styles from "./Header.module.css";
import { usePageBackground } from "@/components/PageBackground/PageBackground";

type Item = { href: string; label: string };

// Hydration has no changing external data to subscribe to. React reads the
// server snapshot first, then the browser snapshot before rendering the portal.
const subscribeToClient = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function publishPublicMenuActivity(active: boolean) {
  document.documentElement.dataset.oknoPublicMenuActive = String(active);
  window.dispatchEvent(new CustomEvent("okno-public-menu-activity", { detail: { active } }));
}

function RollingLink({ href, label, current, onClick }: Item & { current?: boolean; onClick?: () => void }) {
  return (
    <Link href={href} className={styles.rolling} aria-label={label} aria-current={current ? "page" : undefined} onClick={onClick} data-models-magnetic>
      <span aria-hidden="true" className={styles.letters}>
        {[...label].map((character, index) => (
          <span className={styles.character} key={`${character}-${index}`}>
            <span style={{ transitionDelay: `${index * 18}ms` }}>
              <span>{character === " " ? "\u00a0" : character}</span>
              <span>{character === " " ? "\u00a0" : character}</span>
            </span>
          </span>
        ))}
      </span>
    </Link>
  );
}

function SiteMorphMenu({ items, currentHref, menuLabel, closeLabel, navigationLabel, mobileNavigationLabel, openAccessible, closeAccessible, compactForCopy, publicSite }: { items: Item[]; currentHref: string; menuLabel: string; closeLabel: string; navigationLabel: string; mobileNavigationLabel: string; openAccessible: string; closeAccessible: string; compactForCopy: boolean; publicSite: boolean }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const [viewport, setViewport] = useState({ width: 1024, height: 768 });
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const activityActive = useRef(false);
  const releaseActivity = useRef<number | null>(null);

  // Suspend decorative shaders before the first menu animation frame. Keep the
  // last canvas frame throughout closing, including a small settling allowance.
  useLayoutEffect(() => {
    if (!publicSite) return;
    if (releaseActivity.current !== null) window.clearTimeout(releaseActivity.current);
    releaseActivity.current = null;
    if (open) {
      activityActive.current = true;
      publishPublicMenuActivity(true);
    } else if (activityActive.current) {
      releaseActivity.current = window.setTimeout(() => {
        releaseActivity.current = null;
        activityActive.current = false;
        publishPublicMenuActivity(false);
      }, reduced ? 0 : 250);
    }
    return () => {
      if (releaseActivity.current !== null) window.clearTimeout(releaseActivity.current);
    };
  }, [open, publicSite, reduced]);

  useEffect(() => () => {
    if (publicSite && activityActive.current) {
      activityActive.current = false;
      publishPublicMenuActivity(false);
    }
  }, [publicSite]);

  useEffect(() => {
    const measure = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
      if (window.innerWidth > (publicSite ? 1360 : 1120) && !compactForCopy) setOpen(false);
    };
    measure();
    window.addEventListener("resize", measure, { passive: true });
    return () => window.removeEventListener("resize", measure);
  }, [compactForCopy, publicSite]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const trigger = toggle.current;
    const shell = root.current?.querySelector<HTMLElement>("[data-menu-shell]");
    if (shell) shell.scrollTop = 0;
    document.body.style.overflow = "hidden";
    trigger?.focus({ preventScroll: true });
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key !== "Tab") return;
      const controls = root.current?.querySelectorAll<HTMLElement>("button, nav a[href]");
      if (!controls?.length) return;
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      trigger?.focus({ preventScroll: true });
    };
  }, [open]);

  // Public navigation should respond within a tap, without waiting for a long
  // shell morph followed by a staggered link entrance. Viewer motion is retained.
  const duration = reduced ? 0 : publicSite ? (open ? 0.28 : 0.2) : 0.68;
  const iconDuration = reduced ? 0 : publicSite ? 0.18 : 0.3;
  // Phones (client feedback, 11 November 2026): the open menu covered the whole screen. It is
  // now a compact panel sized to its links (44px rows, 4px apart) under the button.
  const phone = viewport.width <= 520;
  const shallow = viewport.width >= 521 && viewport.height <= 520 && viewport.width > viewport.height;
  const expandedWidth = shallow ? Math.min(620, viewport.width - 48)
    : phone ? Math.max(220, Math.min(300, viewport.width - 32)) : 440;
  const expandedHeight = phone
    ? Math.max(280, Math.min(viewport.height - 32, 64 + items.length * 44 + (items.length - 1) * 4 + 18))
    : Math.max(280, Math.min(640, viewport.height - 32));
  const labelLength = Math.max(menuLabel.length, closeLabel.length);
  const collapsedWidth = publicSite
    ? Math.max(92, Math.min(220, viewport.width - 32, labelLength * 8 + 48))
    : Math.max(100, Math.min(220, labelLength * 9 + 52));
  return (
    <div className={styles.menuPosition} ref={root} style={{ width: collapsedWidth }}>
      <motion.div
        className={styles.menuShell}
        data-menu-shell
        role={open ? "dialog" : undefined}
        aria-modal={open || undefined}
        aria-label={open ? navigationLabel : undefined}
        initial={false}
        animate={{ width: open ? expandedWidth : collapsedWidth, height: open ? expandedHeight : publicSite ? 44 : 46, borderRadius: open ? 24 : 30 }}
        transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
      >
        <motion.div className={styles.menuCircle} aria-hidden="true" initial={false} animate={{ bottom: open ? "-20%" : "-200%" }} transition={{ duration, ease: [0.22, 1, 0.36, 1] }} />
        <button
          ref={toggle}
          data-models-magnetic
          className={styles.menuToggle}
          style={{ width: collapsedWidth }}
          type="button"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? closeAccessible : openAccessible}
          onClick={() => setOpen((current) => !current)}
          data-open={open}
        >
          <span data-type-field={"header.menu.close"}>{open ? closeLabel : menuLabel}</span>
          <span className={styles.menuIcon} aria-hidden="true">
            <motion.i animate={{ rotate: open ? 45 : 0, y: open ? 0 : -5 }} transition={{ duration: iconDuration }} />
            <motion.i animate={{ opacity: open ? 0 : 1, scaleX: open ? 0.3 : 1 }} transition={{ duration: reduced ? 0 : publicSite ? 0.14 : 0.2 }} />
            <motion.i animate={{ rotate: open ? -45 : 0, y: open ? 0 : 5 }} transition={{ duration: iconDuration }} />
          </span>
        </button>
        <nav id={menuId} className={styles.menuLinks} aria-label={mobileNavigationLabel} inert={!open} aria-hidden={!open}>
          {items.map((item, index) => (
            <motion.div key={item.href} initial={false} animate={{ opacity: open ? 1 : 0, y: open ? 0 : publicSite ? 4 : 8 }} transition={{ duration: reduced ? 0 : publicSite ? (open ? 0.16 : 0.1) : 0.4, delay: open && !reduced && !publicSite ? 0.16 + 0.035 * index : 0 }}>
              <RollingLink {...item} current={isSiteNavigationActive(currentHref, item.href)} onClick={() => setOpen(false)} />
            </motion.div>
          ))}
        </nav>
      </motion.div>
    </div>
  );
}

type HeaderProps = {
  tone?: "dark" | "light";
  enquiryHref?: string;
  enquiryLabel?: string;
  currentHref?: string;
  // Accepted while existing page compositions move to this shared header.
  variant?: "glass" | "immersive";
  mobileOnly?: boolean;
  trapFocus?: boolean;
};

export default function Header({ tone, variant, enquiryHref = "/enquiry", enquiryLabel, currentHref }: HeaderProps) {
  const values = useSiteContentMap();
  const get = (key: string, fallback: string) => values[`header.${key}`] || fallback;
  const brandName = values["brand.logo.alt"] || "OKNO Modhomes";
  const pathname = usePathname();
  // The shared header also serves the frozen customer configurator.
  const publicSite = !/^\/models\/signature\/[^/]+\/configure(?:\/|$)/.test(pathname ?? "");
  const activePath = currentHref ?? pathname ?? "/";
  const pageBackground = usePageBackground();
  const paperHeader = pageBackground === "paper" && /^(?:\/projects|\/process|\/about|\/testimonials|\/hospitality|\/models$)(?:\/|$)/.test(pathname ?? "");
  const resolvedTone = paperHeader ? "light" : tone ?? (variant === "glass" ? "light" : "dark");
  // Testimonials is a public page; keep the existing customer configurator's
  // navigation contract unchanged.
  const navigationItems = publicSite
    ? [...siteNavigationItems, { href: "/testimonials", label: "Testimonials" }]
    : siteNavigationItems;
  const navigation = navigationItems.map(item => ({ ...item, label: get(`nav.${item.href.slice(1)}`, item.label) }));
  const enquireLabel = enquiryLabel ?? get("action.enquire", "Enquire");
  // The phone menu keeps one-word destinations; a page-specific label such as
  // "Enquire about Forza" stays on the desktop button, and both link to the same enquiry.
  const items = [{ href: "/", label: get("nav.home", "Home") }, ...navigation, { href: enquiryHref, label: get("action.enquire", "Enquire") }];
  const menuLabel = get("menu.open", "Menu");
  const closeLabel = get("menu.close", "Close");
  const navigationLabel = get("menu.navigation-label", "Site navigation");
  // Owner request (11 November 2026): the header stays in view on every page and turns to
  // frosted glass once the page has scrolled.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  // Page canvases deliberately isolate their backgrounds. Move the public fixed
  // header out of those stacking contexts so its menu also covers the shared footer.
  // Keep server markup and the protected customer configurator inline.
  const portalReady = useSyncExternalStore(subscribeToClient, clientSnapshot, serverSnapshot);
  const compactForCopy = navigation.some(item => item.label.length > 20) || navigation.reduce((length, item) => length + item.label.length, 0) > 90;
  const header = (
    <header className={styles.header} data-type-section="shared.header" data-tone={resolvedTone} data-copy-compact={compactForCopy} data-scrolled={scrolled} data-site-header data-public-site={publicSite}>
      <div className={styles.shell}>
        <MagneticLink href="/" className={styles.logo} aria-label={`${brandName} home`} data-models-magnetic>
          <OknoLogo tone={resolvedTone === "light" ? "dark" : "light"} priority />
        </MagneticLink>
        <nav className={styles.navigation} aria-label={get("nav.accessible-label", "Primary navigation")}>
          {navigation.map((item) => <RollingLink key={item.href} {...item} current={isSiteNavigationActive(activePath, item.href)} />)}
        </nav>
        <div className={styles.actions} data-type-field={"header.menu.open"}>
          <SubtleLink href={enquiryHref} className={styles.enquire} tone={resolvedTone === "light" ? "paper" : "glass"} data-models-magnetic data-type-field={"header.action.enquire"}>{enquireLabel}</SubtleLink>
          <SiteMorphMenu items={items} currentHref={activePath} menuLabel={menuLabel} closeLabel={closeLabel} navigationLabel={navigationLabel}
            mobileNavigationLabel={get("menu.mobile-navigation-label", "Mobile navigation")}
            openAccessible={get("menu.open-accessible", "Open navigation")}
            closeAccessible={get("menu.close-accessible", "Close navigation")}
            compactForCopy={compactForCopy} publicSite={publicSite} />
        </div>
      </div>
    </header>
  );
  return publicSite && portalReady ? createPortal(header, document.body) : header;
}
