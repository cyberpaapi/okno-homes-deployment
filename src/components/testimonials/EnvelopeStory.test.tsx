import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialTestimonialItems, testimonialsFromItems } from '@/lib/testimonialCollections';
import EnvelopeStory from './EnvelopeStory';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { Matrix4, Vector3 } from 'three';
import { useTestimonialMotionPreference } from './useTestimonialMotionPreference';

const scrollingElementDescriptor = Object.getOwnPropertyDescriptor(document, 'scrollingElement');
let reducedMotion = false;
let phoneLayout = false;
let documentPosition = 0;
const phoneListeners = new Set<(event: MediaQueryListEvent) => void>();
const mediaListeners = new Set<(event: MediaQueryListEvent) => void>();
const preferenceQuery = {
  get matches() { return reducedMotion; },
  media: '(prefers-reduced-motion: reduce)',
  addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => mediaListeners.add(listener),
  removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => mediaListeners.delete(listener),
  addListener: (listener: (event: MediaQueryListEvent) => void) => mediaListeners.add(listener),
  removeListener: (listener: (event: MediaQueryListEvent) => void) => mediaListeners.delete(listener),
};
const phoneQuery = {
  get matches() { return phoneLayout; },
  media: '(max-width: 700px)',
  addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => phoneListeners.add(listener),
  removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => phoneListeners.delete(listener),
  addListener: (listener: (event: MediaQueryListEvent) => void) => phoneListeners.add(listener),
  removeListener: (listener: (event: MediaQueryListEvent) => void) => phoneListeners.delete(listener),
};
function scrollDocument(top: number) {
  documentPosition = top;
  document.documentElement.scrollTop = top;
  document.dispatchEvent(new Event('scroll'));
  window.dispatchEvent(new Event('scroll'));
}
function changePreference(reduced: boolean) {
  act(() => {
    reducedMotion = reduced;
    for (const listener of mediaListeners) listener({ matches: reduced, media: preferenceQuery.media } as MediaQueryListEvent);
  });
}
function expectStaticPostcards(container: HTMLElement) {
  expect(container.querySelector('[data-envelope-story]')).toHaveAttribute('data-reduced-motion', 'true');
  expect(container.querySelector('[data-envelope-story]')).toHaveAttribute('data-reading', 'true');
  expect(container.querySelector<HTMLElement>('[data-envelope-seal]')?.style.opacity).toBe('0');
  const cards = container.querySelectorAll<HTMLElement>('[data-postcard-turn]');
  expect(cards).toHaveLength(6);
  for (const card of cards) {
    expect(card.style.opacity).toBe('1');
    expect(card.style.transform).toBe('none');
    expect(card).toHaveAttribute('data-static', 'true');
    expect(card).toHaveAttribute('data-reading', 'true');
  }
}
const testimonials = testimonialsFromItems(initialTestimonialItems);
function StoryContent() {
  return <><div data-envelope-intro><h1 id="testimonials-title">Our stories</h1></div><div data-envelope-footer>Read the stories</div></>;
}
function storyHeight(element: HTMLElement) {
  const reveal = parseFloat(element.style.getPropertyValue('--envelope-reveal-travel')) || 2400;
  const step = parseFloat(element.style.getPropertyValue('--envelope-review-step')) || 800;
  const reading = parseFloat(element.style.getPropertyValue('--envelope-reading-travel'));
  return 800 + reveal + (Number.isFinite(reading) ? reading : step * 6);
}
function deckPosition(story: HTMLElement, index: number) {
  return parseFloat(story.style.getPropertyValue('--envelope-reveal-travel')) + index * parseFloat(story.style.getPropertyValue('--envelope-review-step'));
}

/** General CSS transform projection: this reads rendered output, independently
 * of the component's fold/depth formula. Orthographic area remains meaningful
 * when a diagonal edge-on sheet still has a large axis-aligned bounding box. */
function cssMatrix(transform: string) {
  const matrix = new Matrix4();
  for (const match of transform.matchAll(/(\w+)\(([^)]+)\)/g)) {
    const values = match[2].split(/[,\s]+/).map(value => parseFloat(value));
    const [a, b, c, d, e, f] = values;
    const operation = new Matrix4();
    switch (match[1]) {
      case 'translateX': operation.makeTranslation(a, 0, 0); break;
      case 'translateY': operation.makeTranslation(0, a, 0); break;
      case 'translateZ': operation.makeTranslation(0, 0, a); break;
      case 'translate': case 'translate3d': operation.makeTranslation(a, b || 0, c || 0); break;
      case 'scale': operation.makeScale(a, b ?? a, 1); break;
      case 'scaleX': operation.makeScale(a, 1, 1); break;
      case 'scaleY': operation.makeScale(1, a, 1); break;
      case 'scale3d': operation.makeScale(a, b, c); break;
      case 'rotate': case 'rotateZ': operation.makeRotationZ(a * Math.PI / 180); break;
      case 'rotateX': operation.makeRotationX(a * Math.PI / 180); break;
      case 'rotateY': operation.makeRotationY(a * Math.PI / 180); break;
      case 'rotate3d': operation.makeRotationAxis(new Vector3(a, b, c).normalize(), d * Math.PI / 180); break;
      case 'matrix': operation.set(a, c, 0, e, b, d, 0, f, 0, 0, 1, 0, 0, 0, 0, 1); break;
      case 'matrix3d': operation.fromArray(values); break;
      default: throw new Error(`Unsupported rendered transform: ${match[1]}`);
    }
    matrix.multiply(operation);
  }
  return matrix;
}
function originMatrix(element: HTMLElement, width: number, height: number) {
  const origin = (element.style.transformOrigin || window.getComputedStyle(element).transformOrigin || '50% 50%').split(/\s+/);
  const coordinate = (value: string, size: number) => value.endsWith('%') ? parseFloat(value) * size / 100 : parseFloat(value);
  const x = coordinate(origin[0], width), y = coordinate(origin[1] || origin[0], height);
  return new Matrix4().makeTranslation(x, y, 0).multiply(cssMatrix(element.style.transform)).multiply(new Matrix4().makeTranslation(-x, -y, 0));
}
function projectedSheet(story: HTMLElement, index = 0) {
  const card = story.querySelector<HTMLElement>(`[data-review-index="${index}"] [data-postcard-turn]`)!;
  const hinge = card.querySelector<HTMLElement>('[data-paper-corner-hinge]')!;
  expect(hinge, 'The physical paper plane needs an observable corner hinge').not.toBeNull();
  const width = parseFloat(story.style.getPropertyValue('--postcard-deck-width'));
  const height = parseFloat(story.style.getPropertyValue('--postcard-deck-height'));
  const corners = [new Vector3(0, 0, 0), new Vector3(width, 0, 0), new Vector3(width, height, 0), new Vector3(0, height, 0)];
  const outside = originMatrix(card, width, height);
  const folded = outside.clone().multiply(originMatrix(hinge, width, height));
  const flatPoints = corners.map(point => point.clone().applyMatrix4(outside));
  const points = corners.map(point => point.clone().applyMatrix4(folded));
  const area = (polygon: Vector3[]) => Math.abs(polygon.reduce((sum, point, index) => {
    const next = polygon[(index + 1) % polygon.length];
    return sum + point.x * next.y - next.x * point.y;
  }, 0)) / 2;
  const center = points.reduce((sum, point) => sum.add(point), new Vector3()).multiplyScalar(.25);
  const outer = cssMatrix(card.style.transform).elements;
  const horizontalScale = Math.hypot(outer[0], outer[1], outer[2]);
  const verticalScale = Math.hypot(outer[4], outer[5], outer[6]);
  return { points, flatPoints, ratio: area(points) / area(flatPoints), width, height, hinge, center, horizontalScale, verticalScale, card };
}

beforeEach(() => {
  reducedMotion = false; phoneLayout = false; documentPosition = 0;
  mediaListeners.clear(); phoneListeners.clear();
  // JSDOM omits the standard scrollingElement used by the actual Motion scroll store.
  Object.defineProperty(document, 'scrollingElement', { configurable: true, value: document.documentElement });
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('innerWidth', 1440);
  vi.stubGlobal('matchMedia', vi.fn((query: string) => query.includes('max-width') ? phoneQuery : preferenceQuery));
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => documentPosition);
  vi.spyOn(window, 'pageYOffset', 'get').mockImplementation(() => documentPosition);
  vi.spyOn(window, 'scrollTo').mockImplementation((options?: ScrollToOptions | number, y?: number) => scrollDocument(typeof options === 'number' ? y ?? 0 : options?.top ?? 0));
  document.documentElement.scrollTop = 0;
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function(this: HTMLElement) { return this.matches('[data-envelope-story]') ? storyHeight(this) : 360; });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function(this: HTMLElement) { return this.matches('[data-envelope-story]') ? storyHeight(this) : 800; });
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(20000);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
    const top = this.matches('[data-envelope-story]') ? -documentPosition : 0;
    const height = this.matches('[data-envelope-story]') ? storyHeight(this) : this.matches('[data-envelope-stage]') ? 800 : 360;
    return { x: 0, y: top, top, left: 0, width: 600, height, right: 600, bottom: top + height, toJSON() {} } as DOMRect;
  });
  window.history.replaceState(null, '', window.location.pathname);
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: function(this: HTMLElement, options: ScrollToOptions) {
    this.scrollLeft = Math.max(0, Math.min(this.scrollWidth - this.clientWidth, options.left ?? 0));
    this.dispatchEvent(new Event('scroll'));
  } });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function(this: HTMLElement) {
    return 0;
  });
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function(this: HTMLElement) {
    return Math.max(600, this.querySelectorAll('[data-testimonial-card]').length * 300);
  });
});
afterEach(() => {
  cleanup();
  if (scrollingElementDescriptor) Object.defineProperty(document, 'scrollingElement', scrollingElementDescriptor);
  else Reflect.deleteProperty(document, 'scrollingElement');
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});

describe('Continuous envelope postcard story', () => {
  it.each(['detachment', 'unmount', 'effect replacement'] as const)('ignores queued resize measurements after %s', lifecycle => {
    const observers: QueuedResizeObserver[] = [];
    class QueuedResizeObserver implements ResizeObserver {
      readonly observed: Element[] = [];
      readonly disconnect = vi.fn();
      constructor(readonly callback: ResizeObserverCallback) { observers.push(this); }
      observe(element: Element) { this.observed.push(element); }
      unobserve() {}
    }
    vi.stubGlobal('ResizeObserver', QueuedResizeObserver);
    const view = render(<EnvelopeStory testimonials={testimonials}><StoryContent /></EnvelopeStory>);
    const observer = observers.find(candidate => candidate.observed.some(element => element.matches('[data-envelope-stage]')))!;
    expect(observer).toBeDefined();
    const rectangles = vi.mocked(HTMLElement.prototype.getBoundingClientRect);
    const deliverQueuedResize = () => act(() => observer.callback([], observer));

    if (lifecycle === 'detachment') view.container.remove();
    else if (lifecycle === 'unmount') view.unmount();
    else view.rerender(<EnvelopeStory testimonials={testimonials.slice()}><StoryContent /></EnvelopeStory>);
    if (lifecycle !== 'detachment') expect(observer.disconnect).toHaveBeenCalledOnce();
    rectangles.mockClear();
    expect(deliverQueuedResize).not.toThrow();
    expect(rectangles).not.toHaveBeenCalled();
  });

  it('hydrates the server snapshot into an already-open reduced-motion envelope without hydration errors', async () => {
    const content = <EnvelopeStory testimonials={testimonials}><StoryContent /></EnvelopeStory>;
    reducedMotion = true;
    const serverHtml = renderToString(content);
    expect(serverHtml).toContain('data-reduced-motion="false"');
    const host = document.createElement('div');
    host.innerHTML = serverHtml;
    document.body.append(host);
    const recoverableError = vi.fn();
    const hydrated = hydrateRoot(host, content, { onRecoverableError: recoverableError });
    try {
      await act(async () => {});
      expectStaticPostcards(host);
      expect(screen.getByRole('heading', { name: 'Our stories' })).toBeVisible();
      expect(recoverableError).not.toHaveBeenCalled();
    } finally {
      await act(async () => hydrated.unmount());
      host.remove();
    }
  });

  it('responds to live motion preference changes in both directions without remounting the page', async () => {
    const view = render(<EnvelopeStory testimonials={testimonials}><StoryContent /></EnvelopeStory>);
    const story = view.container.querySelector('[data-envelope-story]');
    expect(story).toHaveAttribute('data-reduced-motion', 'false');
    changePreference(true);
    expectStaticPostcards(view.container);
    expect(view.container.querySelector('[data-envelope-story]')).toBe(story);
    changePreference(false);
    expect(story).toHaveAttribute('data-reduced-motion', 'false');
    await waitFor(() => expect(view.container.querySelector<HTMLElement>('[data-envelope-seal]')?.style.opacity).toBe('1'));
    changePreference(true);
    expectStaticPostcards(view.container);
    expect(screen.getByRole('heading', { name: 'Our stories' })).toBeVisible();
  });

  it('unsubscribes the actual motion preference store when its consumer unmounts', () => {
    function PreferenceConsumer() {
      return <output>{String(useTestimonialMotionPreference())}</output>;
    }
    const view = render(<PreferenceConsumer />);
    expect(screen.getByRole('status')).toHaveTextContent('false');
    expect(mediaListeners.size).toBe(1);
    changePreference(true);
    expect(screen.getByRole('status')).toHaveTextContent('true');
    view.unmount();
    expect(mediaListeners.size).toBe(0);
    changePreference(false);
    expect(mediaListeners.size).toBe(0);
  });

  it('renders each review once as the same letter front and photographic back, with its heading persistent', () => {
    reducedMotion = true;
    const { container } = render(<EnvelopeStory testimonials={testimonials}><StoryContent /><a href="#testimonial-stories">Read the stories</a></EnvelopeStory>);
    expect(screen.getByRole('heading', { name: 'Our stories' })).toBeVisible();
    const cards = container.querySelectorAll('[data-testimonial-card="original"]');
    expect(cards).toHaveLength(6);
    expect(new Set(Array.from(cards, card => card.getAttribute('data-review-id'))).size).toBe(6);
    cards.forEach((card, index) => {
      const front = card.querySelector('[data-postcard-front]')!;
      const back = card.querySelector('[data-postcard-back]')!;
      expect(front).toHaveAttribute('aria-hidden', 'true');
      expect(front).toHaveTextContent(testimonials[index].quote);
      expect(front).toHaveTextContent(testimonials[index].location[0]);
      expect(front.querySelector('img')).toBeNull();
      expect(front.querySelector('a, button, input, [tabindex]')).toBeNull();
      expect(back.querySelector('blockquote')).toHaveTextContent(testimonials[index].quote);
      expect(within(back as HTMLElement).getByRole('img', { name: testimonials[index].image.alt })).toBeInTheDocument();
      expect(back.querySelector('figcaption')).toHaveTextContent(testimonials[index].name);
      expect(card.querySelectorAll('img')).toHaveLength(1);
      expect(back.querySelector('img')!.compareDocumentPosition(back.querySelector('blockquote')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(back.querySelector('[role="group"]')).toHaveAttribute('tabindex', '-1');
    });
  });

  it('navigates finite deck positions through document-scrolling buttons and keyboard controls at every width', async () => {
    const view = render(<EnvelopeStory testimonials={testimonials} readRequest={1}><StoryContent /></EnvelopeStory>);
    const story = view.container.querySelector<HTMLElement>('[data-envelope-story]')!;
    const region = screen.getByRole('region', { name: 'Testimonial stories' });
    const previous = screen.getByRole('button', { name: 'Previous testimonial' });
    const next = screen.getByRole('button', { name: 'Next testimonial' });
    await waitFor(() => expect(story).toHaveAttribute('data-reading', 'true'));
    expect(story).toHaveAttribute('data-active-review', '0');
    expect(previous).toBeDisabled(); expect(next).toBeEnabled();
    const originalCards = Array.from(story.querySelectorAll('[data-testimonial-card]'));
    for (let index = 1; index < testimonials.length; index += 1) {
      fireEvent.click(next);
      await waitFor(async () => { await act(async () => {}); expect(story).toHaveAttribute('data-active-review', String(index)); }, { timeout: 2500, onTimeout: () => new Error(JSON.stringify({ expectedIndex: index, active: story.dataset.activeReview, documentPosition, calls: vi.mocked(window.scrollTo).mock.calls })) });
    }
    expect(next).toBeDisabled(); expect(previous).toBeEnabled();
    expect(region.scrollLeft).toBe(0);
    fireEvent.keyDown(region, { key: 'ArrowLeft' });
    await waitFor(() => expect(story).toHaveAttribute('data-active-review', '4'), { timeout: 2500 });
    fireEvent.keyDown(region, { key: 'Home' });
    await waitFor(() => expect(story).toHaveAttribute('data-active-review', '0'), { timeout: 2500 });
    expect(previous).toBeDisabled();
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    await waitFor(() => expect(story).toHaveAttribute('data-active-review', '1'), { timeout: 2500 });
    fireEvent.keyDown(region, { key: 'End' });
    await waitFor(() => expect(story).toHaveAttribute('data-active-review', '5'), { timeout: 2500 });
    expect(next).toBeDisabled();
    Array.from(story.querySelectorAll('[data-testimonial-card]')).forEach((card, index) => expect(card).toBe(originalCards[index]));
    expect(window.scrollTo).toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Our stories' })).toBeVisible();
  }, 20000);

  it('exposes only the active deck review to assistive technology without duplicating its records', async () => {
    const view = render(<EnvelopeStory testimonials={testimonials} readRequest={1}><StoryContent /></EnvelopeStory>);
    const story = view.container.querySelector<HTMLElement>('[data-envelope-story]')!;
    await waitFor(() => expect(story).toHaveAttribute('data-reading', 'true'));
    const cards = Array.from(story.querySelectorAll<HTMLElement>('[data-testimonial-card]'));
    expect(cards).toHaveLength(6);
    expect(within(screen.getByRole('region', { name: 'Testimonial stories' })).getAllByRole('listitem')).toHaveLength(1);
    cards.forEach((card, index) => {
      expect(card).toHaveAttribute('data-active', String(index === 0));
      if (index) { expect(card).toHaveAttribute('aria-hidden', 'true'); expect(card).toHaveAttribute('inert'); }
      else { expect(card).not.toHaveAttribute('aria-hidden', 'true'); expect(card).not.toHaveAttribute('inert'); }
    });
    expect(cards[0].querySelector('[role="group"]')).toHaveAttribute('tabindex', '0');
  });

  it.each([
    { entry: 'ordinary Read', phone: false }, { entry: 'direct document scroll', phone: false },
    { entry: 'ordinary Read', phone: true }, { entry: 'direct document scroll', phone: true },
  ])('hands the front card sideways to the back on phone=$phone through $entry and reverses it', async ({ entry, phone }) => {
    phoneLayout = phone;
    vi.stubGlobal('innerWidth', phone ? 390 : 1280);
    const availableWidth = phone ? 350 : 960;
    const availableHeight = 505;
    const standardBounds = vi.mocked(HTMLElement.prototype.getBoundingClientRect).getMockImplementation()!;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
      const box = standardBounds.call(this);
      return this.matches('[data-postcard-area]') ? { ...box, width: availableWidth, right: availableWidth, height: availableHeight, bottom: availableHeight } as DOMRect : box;
    });
    const content = <StoryContent />;
    const view = render(<EnvelopeStory testimonials={testimonials}>{content}</EnvelopeStory>);
    const story = view.container.querySelector<HTMLElement>('[data-envelope-story]')!;
    const originalCards = Array.from(story.querySelectorAll('[data-testimonial-card]'));
    const contained = (plane: ReturnType<typeof projectedSheet>) => {
      const left = (availableWidth - plane.width) / 2;
      const top = (availableHeight - plane.height) / 2;
      expect(Math.min(...plane.points.map(point => point.x)) + left).toBeGreaterThanOrEqual(-1);
      expect(Math.max(...plane.points.map(point => point.x)) + left).toBeLessThanOrEqual(availableWidth + 1);
      expect(Math.min(...plane.points.map(point => point.y)) + top).toBeGreaterThanOrEqual(-1);
      expect(Math.max(...plane.points.map(point => point.y)) + top).toBeLessThanOrEqual(availableHeight + 1);
      expect(Math.abs(plane.horizontalScale - plane.verticalScale)).toBeLessThan(.00001);
    };
    await act(async () => { await new Promise<void>(resolve => window.requestAnimationFrame(() => resolve())); });
    if (entry === 'ordinary Read') {
      view.rerender(<EnvelopeStory testimonials={testimonials} readRequest={1}>{content}</EnvelopeStory>);
      await waitFor(() => expect(story).toHaveAttribute('data-reading', 'true'), { timeout: 3000 });
      await act(async () => scrollDocument(deckPosition(story, 0)));
      // The ordinary entry must finish before the next native gesture; jumping
      // during the last opening frames can conceal a lost Motion dependency.
      await act(async () => { await new Promise(resolve => window.setTimeout(resolve, 1000)); });
      const restingCenters = [1, 2, 3].map(index => projectedSheet(story, index).center.x);
      const rearSpread = Math.max(...restingCenters) - Math.min(...restingCenters);
      if (phone) expect(rearSpread).toBeLessThan(20);
      else expect(rearSpread).toBeGreaterThan(20);
      [0, 1, 2, 3].forEach(index => contained(projectedSheet(story, index)));
    }
    const step = parseFloat(story.style.getPropertyValue('--envelope-review-step'));
    await act(async () => scrollDocument(deckPosition(story, 0) + .65 * step));
    await waitFor(() => {
      expect(story).toHaveAttribute('data-reading', 'true');
      expect(projectedSheet(story).ratio).toBeLessThan(.995);
    }, { timeout: 3000 });
    await act(async () => scrollDocument(deckPosition(story, 0) + .74 * step));
    await waitFor(() => expect(projectedSheet(story).ratio).toBeLessThan(.5), { timeout: 2500 });
    const approaching = projectedSheet(story);
    contained(approaching);
    const bottomLeft = approaching.points[3], flatBottomLeft = approaching.flatPoints[3];
    expect(bottomLeft.x - flatBottomLeft.x).toBeGreaterThan(approaching.width * .05);
    expect(flatBottomLeft.y - bottomLeft.y).toBeGreaterThan(approaching.height * .03);
    expect(bottomLeft.z - flatBottomLeft.z).toBeGreaterThan(approaching.height * .05);
    await act(async () => scrollDocument(deckPosition(story, 0) + .774 * step));
    await waitFor(() => {
      expect(story).toHaveAttribute('data-active-review', '0');
      expect(projectedSheet(story).ratio).toBeLessThan(.037);
    }, { timeout: 2500 });
    const before = projectedSheet(story);
    const sideExcursion = before.center.x - before.width / 2;
    expect(sideExcursion).toBeGreaterThan(phone ? 18 : 100);
    expect(before.center.y).toBeGreaterThanOrEqual(before.height / 2 - 12);
    contained(before);
    const previousTransform = before.hinge.style.transform;
    await act(async () => scrollDocument(deckPosition(story, 0) + .776 * step));
    await waitFor(() => {
      expect(story).toHaveAttribute('data-active-review', '1');
      expect(projectedSheet(story).hinge.style.transform).not.toBe(previousTransform);
      expect(projectedSheet(story).ratio).toBeLessThan(.037);
    }, { timeout: 2500 });
    const after = projectedSheet(story);
    contained(after);
    before.points.forEach((point, index) => expect(after.points[index].distanceTo(point)).toBeLessThan(4));
    expect(story.querySelector('[data-review-index="0"]')).toHaveAttribute('aria-hidden', 'true');
    expect(story.querySelector('[data-review-index="1"]')).not.toHaveAttribute('aria-hidden', 'true');
    await act(async () => scrollDocument(deckPosition(story, 0) + .65 * step));
    await waitFor(() => {
      expect(story).toHaveAttribute('data-active-review', '0');
      expect(projectedSheet(story).ratio).toBeGreaterThan(.9);
      expect(projectedSheet(story).center.x).toBeLessThan(before.center.x - sideExcursion * .3);
    }, { timeout: 2500 });
    await act(async () => scrollDocument(0));
    await waitFor(() => expect(story.querySelector<HTMLElement>('[data-envelope-seal]')?.style.opacity).toBe('1'), { timeout: 2500 });
    expect(screen.getByRole('heading', { name: 'Our stories' })).toBeVisible();
    Array.from(story.querySelectorAll('[data-testimonial-card]')).forEach((card, index) => expect(card).toBe(originalCards[index]));
    expect(originalCards).toHaveLength(6);
  }, 18000);

  it('clamps a last-card selection when the published collection shrinks, empties and becomes a single review', async () => {
    const content = <StoryContent />;
    const view = render(<EnvelopeStory testimonials={testimonials} readRequest={1}>{content}</EnvelopeStory>);
    const story = view.container.querySelector<HTMLElement>('[data-envelope-story]')!;
    await waitFor(() => expect(story).toHaveAttribute('data-reading', 'true'));
    const region = screen.getByRole('region', { name: 'Testimonial stories' });
    fireEvent.keyDown(region, { key: 'End' });
    await waitFor(() => expect(story).toHaveAttribute('data-active-review', '5'), { timeout: 2500 });
    view.rerender(<EnvelopeStory testimonials={testimonials.slice(0, 2)} readRequest={1}>{content}</EnvelopeStory>);
    await waitFor(() => {
      expect(Number(story.dataset.activeReview)).toBeLessThan(2);
      const accessible = within(region).getAllByRole('listitem');
      expect(accessible).toHaveLength(1);
      expect(accessible[0]).not.toHaveAttribute('inert');
    }, { timeout: 2500 });
    view.rerender(<EnvelopeStory testimonials={[]} readRequest={1}>{content}</EnvelopeStory>);
    await waitFor(() => expect(within(region).queryAllByRole('listitem')).toHaveLength(0));
    expect(screen.getByRole('button', { name: 'Previous testimonial' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next testimonial' })).toBeDisabled();
    view.rerender(<EnvelopeStory testimonials={testimonials.slice(0, 1)} readRequest={1}>{content}</EnvelopeStory>);
    await waitFor(() => expect(story).toHaveAttribute('data-active-review', '0'));
    expect(within(region).getAllByRole('listitem')).toHaveLength(1);
    expect(within(region).getByRole('img', { name: testimonials[0].image.alt })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous testimonial' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next testimonial' })).toBeDisabled();
  }, 12000);

  it('opens and focuses the actual same postcard rail when the read request changes', async () => {
    const content = <StoryContent />;
    const view = render(<EnvelopeStory testimonials={testimonials}>{content}</EnvelopeStory>);
    const originalCards = Array.from(view.container.querySelectorAll('[data-testimonial-card]'));
    view.rerender(<EnvelopeStory testimonials={testimonials} readRequest={1}>{content}</EnvelopeStory>);
    const rail = screen.getByRole('region', { name: 'Testimonial stories' });
    expect(rail).toHaveFocus();
    await waitFor(() => expect(view.container.querySelector('[data-envelope-story]')).toHaveAttribute('data-reading', 'true'));
    Array.from(view.container.querySelectorAll('[data-testimonial-card]')).forEach((card, index) => expect(card).toBe(originalCards[index]));
    expect(screen.getByRole('heading', { name: 'Our stories' })).toBeVisible();
  });

  it('returns to the envelope on upward document scroll after Read stories while the positive request remains', async () => {
    const view = render(<EnvelopeStory testimonials={testimonials} readRequest={1}><StoryContent /></EnvelopeStory>);
    const story = view.container.querySelector('[data-envelope-story]');
    const cards = Array.from(view.container.querySelectorAll('[data-testimonial-card]'));
    await waitFor(() => expect(story).toHaveAttribute('data-reading', 'true'));
    await act(async () => scrollDocument(0));
    await waitFor(() => expect(story).toHaveAttribute('data-reading', 'false'), { timeout: 2500 });
    await waitFor(() => expect(view.container.querySelector<HTMLElement>('[data-envelope-seal]')?.style.opacity).toBe('1'), { timeout: 2500 });
    expect(screen.getByRole('heading', { name: 'Our stories' })).toBeVisible();
    Array.from(view.container.querySelectorAll('[data-testimonial-card]')).forEach((card, index) => expect(card).toBe(cards[index]));
  });

  it('returns to the envelope on upward document scroll after an explicit desktop arrow action', async () => {
    const view = render(<EnvelopeStory testimonials={testimonials}><StoryContent /></EnvelopeStory>);
    const story = view.container.querySelector('[data-envelope-story]');
    fireEvent.click(screen.getByRole('button', { name: 'Next testimonial' }));
    await waitFor(() => expect(story).toHaveAttribute('data-reading', 'true'));
    expect(window.scrollTo).toHaveBeenCalled();
    await act(async () => scrollDocument(0));
    await waitFor(() => expect(story).toHaveAttribute('data-reading', 'false'), { timeout: 2500 });
    await waitFor(() => expect(view.container.querySelector<HTMLElement>('[data-envelope-seal]')?.style.opacity).toBe('1'), { timeout: 2500 });
    expect(screen.getByRole('heading', { name: 'Our stories' })).toBeVisible();
  });

  it('uses the same document-driven layered deck on phones and reverses from a later card to the envelope', async () => {
    phoneLayout = true;
    vi.stubGlobal('innerWidth', 390);
    const view = render(<EnvelopeStory testimonials={testimonials} readRequest={1}><StoryContent /></EnvelopeStory>);
    const story = view.container.querySelector<HTMLElement>('[data-envelope-story]')!;
    await waitFor(() => expect(story).toHaveAttribute('data-reading', 'true'));
    const cards = Array.from(story.querySelectorAll('[data-testimonial-card]'));
    expect(cards).toHaveLength(testimonials.length);
    testimonials.forEach((testimonial, index) => expect(cards[index]).toHaveAttribute('data-review-id', testimonial.id));
    const region = screen.getByRole('region', { name: 'Testimonial stories' });
    fireEvent.keyDown(region, { key: 'End' });
    await waitFor(() => expect(story).toHaveAttribute('data-active-review', '5'), { timeout: 2500 });
    await act(async () => scrollDocument(deckPosition(story, 2) + 20));
    await waitFor(() => expect(story).toHaveAttribute('data-active-review', '2'), { timeout: 2500 });
    await act(async () => scrollDocument(0));
    await waitFor(() => expect(story).toHaveAttribute('data-reading', 'false'), { timeout: 2500 });
    await waitFor(() => expect(story.querySelector<HTMLElement>('[data-envelope-seal]')?.style.opacity).toBe('1'), { timeout: 2500 });
    Array.from(story.querySelectorAll('[data-testimonial-card]')).forEach((card, index) => expect(card).toBe(cards[index]));
    expect(screen.getByRole('heading', { name: 'Our stories' })).toBeVisible();
  }, 12000);

  it('shows final photographic postcards immediately for reduced motion without hiding its readable children', () => {
    reducedMotion = true;
    const { container } = render(<EnvelopeStory testimonials={testimonials}><StoryContent /></EnvelopeStory>);
    expectStaticPostcards(container);
    expect(screen.getByRole('heading', { name: 'Our stories' })).toBeVisible();
  });

  it('remeasures footer clearance on content resizing and disconnects its observer and resize listener', () => {
    reducedMotion = true;
    let footerHeight = 200;
    let notifyResize = () => {};
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { notifyResize = callback; }
      observe = observe;
      disconnect = disconnect;
    });
    const removeListener = vi.spyOn(window, 'removeEventListener');
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
      const height = this.matches('[data-envelope-footer]') ? footerHeight : this.matches('[data-envelope-stage]') ? 800 : 240;
      return { x: 0, y: 0, top: 0, left: 0, width: 600, height, right: 600, bottom: height, toJSON() {} } as DOMRect;
    });
    const view = render(<EnvelopeStory testimonials={testimonials}><div data-envelope-intro><h1 id="testimonials-title">Our stories</h1></div><div data-envelope-footer>Disclosure and reading controls</div></EnvelopeStory>);
    const story = view.container.querySelector<HTMLElement>('[data-envelope-story]')!;
    const initialClearance = parseFloat(story.style.getPropertyValue('--envelope-footer-clearance'));
    expect(initialClearance).toBeGreaterThanOrEqual(footerHeight);
    expect(observe).toHaveBeenCalledWith(view.container.querySelector('[data-envelope-footer]'));
    footerHeight = 260;
    act(() => notifyResize());
    expect(parseFloat(story.style.getPropertyValue('--envelope-footer-clearance'))).toBeGreaterThan(initialClearance);
    view.unmount();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(removeListener).toHaveBeenCalledWith('resize', expect.any(Function));
  });

  it('omits the empty envelope and accepts a single incomplete review without borrowing other customer text', () => {
    const view = render(<EnvelopeStory testimonials={[]}><StoryContent /></EnvelopeStory>);
    expect(view.container.querySelector('[data-testimonial-card]')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Our stories' })).toBeVisible();
    const incomplete = testimonialsFromItems([{ id: 'incomplete', fields: { name: 'Draft only' } }]);
    view.rerender(<EnvelopeStory testimonials={incomplete}><StoryContent /></EnvelopeStory>);
    expect(view.container.querySelectorAll('[data-testimonial-card]')).toHaveLength(1);
    expect(view.container.querySelector('[data-testimonial-card]')).toHaveTextContent('Draft only');
    expect(view.container).not.toHaveTextContent(testimonials[0].quote);
  });
});
