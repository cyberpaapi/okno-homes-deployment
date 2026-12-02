import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentItem } from '@/lib/contentCollections';
import { initialTestimonialItems, testimonialDisclosureId } from '@/lib/testimonialCollections';
import TestimonialsExperience from './TestimonialsExperience';

vi.mock('@/components/projects/21st/SilkBackground', () => ({
  SilkBackground: ({ maxPixels, fps, interactive, animated, paused }: { maxPixels: number; fps: number; interactive: boolean; animated?: boolean; paused?: boolean }) => <canvas data-testid="silk-background" data-max-pixels={maxPixels} data-fps={fps} data-interactive={String(interactive)} data-animated={String(animated)} data-paused={String(paused)} />,
}));
vi.mock('@/components/Header/Header', () => ({ default: () => <header>Site navigation</header> }));
vi.mock('@/components/ui/SubtleAction', () => ({ SubtleLink: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => <a href={href} className={className}>{children}</a> }));
vi.mock('@/lib/useSiteContent', () => ({ useSiteCollection: (_: string, initialItems: ContentItem[]) => initialItems, useSiteContentMap: () => ({}) }));
const region = () => screen.getByRole('region', { name: 'Testimonial stories' });
const scrollIntoView = vi.fn();
let reducedMotion = false;
const mediaListeners = new Set<(event: MediaQueryListEvent) => void>();
beforeEach(() => {
  reducedMotion = true; mediaListeners.clear();
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({ get matches() { return query.includes('prefers-reduced-motion') && reducedMotion; }, addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => mediaListeners.add(listener), removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => mediaListeners.delete(listener) })));
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });
  scrollIntoView.mockClear();
  window.history.replaceState(null, '', window.location.pathname);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('Testimonials reading experience', () => {
  it('retains the silk canvas through document and inner reading, then resumes after input settles', () => {
    vi.useFakeTimers();
    const schedule = vi.spyOn(window, 'setTimeout');
    const cancel = vi.spyOn(window, 'clearTimeout');
    try {
      reducedMotion = false;
      const view = render(<TestimonialsExperience />);
      const canvas = screen.getByTestId('silk-background');
      fireEvent.scroll(window);
      expect(canvas).toHaveAttribute('data-paused', 'true');
      act(() => vi.advanceTimersByTime(350));
      fireEvent.scroll(region().querySelector('[role="group"]')!);
      act(() => vi.advanceTimersByTime(350));
      expect(canvas).toHaveAttribute('data-paused', 'true');
      expect(screen.getByTestId('silk-background')).toBe(canvas);
      act(() => vi.advanceTimersByTime(150));
      expect(canvas).toHaveAttribute('data-paused', 'false');
      expect(canvas).toHaveAttribute('data-animated', 'true');
      fireEvent.scroll(window);
      const idleTimerIndex = schedule.mock.calls.findLastIndex(call => call[1] === 500);
      const idleTimer = schedule.mock.results[idleTimerIndex].value;
      view.unmount();
      expect(cancel).toHaveBeenCalledWith(idleTimer);
      const scheduled = schedule.mock.calls.filter(call => call[1] === 500).length;
      fireEvent.scroll(window);
      expect(schedule.mock.calls.filter(call => call[1] === 500)).toHaveLength(scheduled);
    } finally { schedule.mockRestore(); cancel.mockRestore(); vi.useRealTimers(); }
  });

  it('freezes and restores Silk immediately when the actual motion preference changes', () => {
    reducedMotion = false;
    const view = render(<TestimonialsExperience />);
    const movingCanvas = screen.getByTestId('silk-background');
    expect(movingCanvas).toHaveAttribute('data-animated', 'true');
    const setPreference = (reduced: boolean) => act(() => {
      reducedMotion = reduced;
      for (const listener of mediaListeners) listener({ matches: reduced, media: '(prefers-reduced-motion: reduce)' } as MediaQueryListEvent);
    });
    setPreference(true);
    const stillCanvas = screen.getByTestId('silk-background');
    expect(stillCanvas).toHaveAttribute('data-animated', 'false');
    expect(stillCanvas).not.toBe(movingCanvas);
    setPreference(false);
    expect(screen.getByTestId('silk-background')).toHaveAttribute('data-animated', 'true');
    expect(screen.getByTestId('silk-background')).not.toBe(stillCanvas);
    view.unmount();
    expect(mediaListeners.size).toBe(0);
  });

  it('keeps every story readable once, with source photos, attribution and the fictional-preview disclosure', () => {
    render(<TestimonialsExperience />);
    expect(screen.getByRole('heading', { level: 1, name: 'Testimonials' })).toBeVisible();
    expect(screen.getAllByText(/Preview: names, quotes and locations are fictional/)).toHaveLength(1);
    const stories = within(region()).getAllByRole('listitem');
    expect(stories).toHaveLength(initialTestimonialItems.length);
    initialTestimonialItems.forEach((item, index) => {
      const story = stories[index];
      expect(within(story).getByRole('img', { name: item.fields.imageAlt })).toBeInTheDocument();
      expect(story.querySelector('blockquote')).toHaveTextContent(item.fields.quote);
      expect(story.querySelector('figcaption')).toHaveTextContent(item.fields.name);
      expect(story).toHaveTextContent(item.fields.locationLine1);
      expect(story).toHaveTextContent(item.fields.locationLine2);
      expect(story).not.toHaveAttribute('aria-hidden', 'true');
      expect(story).not.toHaveAttribute('inert');
    });
    expect(document.querySelector('script[type="application/ld+json"]')).toBeNull();
    const silk = screen.getByTestId('silk-background');
    expect(silk).toHaveAttribute('data-max-pixels', '180000');
    expect(silk).toHaveAttribute('data-fps', '12');
    expect(silk).toHaveAttribute('data-interactive', 'false');
    expect(silk.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Talk to OKNO' })).toHaveAttribute('href', '/enquiry');
    expect(screen.getByRole('link', { name: 'Explore our homes' })).toHaveAttribute('href', '/models');
  });

  it('provides a direct focusable reading destination without requiring the scroll sequence', () => {
    render(<TestimonialsExperience />);
    const read = screen.getByRole('link', { name: 'Read the stories' });
    expect(read).toHaveAttribute('href', `#${region().id}`);
    expect(region()).toHaveAttribute('tabindex', '0');
    fireEvent.click(read);
    expect(region()).toHaveFocus();
  });

  it.each([0, 1, 6])('renders %i supplied reviews once, with finite navigation and no automatic rotation', (count) => {
    render(<TestimonialsExperience initialItems={initialTestimonialItems.slice(0, count)} />);
    expect(within(region()).queryAllByRole('listitem')).toHaveLength(count);
    expect(screen.queryByRole('button', { name: /testimonial rotation/i })).toBeNull();
    if (count < 2) {
      for (const button of screen.queryAllByRole('button', { name: /previous testimonial|next testimonial/i })) expect(button).toBeDisabled();
    }
    if (!count) for (const item of initialTestimonialItems) expect(screen.queryByText(item.fields.name)).toBeNull();
  });

  it('keeps long text, many reviews and literal CMS punctuation intact', () => {
    const quote = 'A long reflection on our home. '.repeat(80) + '<script>not markup</script>';
    const items = Array.from({ length: 15 }, (_, index) => ({ id: `long-${index}`, fields: { ...initialTestimonialItems[0].fields, name: `Owner ${index}`, quote } }));
    render(<TestimonialsExperience initialItems={items} />);
    expect(within(region()).getAllByRole('listitem')).toHaveLength(15);
    for (const blockquote of region().querySelectorAll('blockquote')) expect(blockquote.textContent).toContain(quote);
    expect(region().querySelector('script')).toBeNull();
  });

  it('preserves incomplete records without supplying fallback customer identity or imagery', () => {
    render(<TestimonialsExperience initialItems={[{ id: 'incomplete', fields: { name: 'Draft name only' } }]} />);
    expect(region()).toHaveTextContent('Draft name only');
    expect(within(region()).queryByRole('img')).toBeNull();
    expect(region()).not.toHaveTextContent(initialTestimonialItems[0].fields.quote);
  });

  it('honours the explicit disclosure choice and editable closing copy', () => {
    render(<TestimonialsExperience initialValues={{ [testimonialDisclosureId]: 'hidden', 'testimonials.closing.heading': 'Tell us about your land', 'testimonials.closing.body': 'A considered place to begin.', 'testimonials.closing.enquiry-label': 'Start a brief', 'testimonials.closing.models-label': 'View homes' }} />);
    expect(screen.queryByText(/Preview: names, quotes and locations are fictional/)).toBeNull();
    expect(screen.getByRole('heading', { name: 'Tell us about your land' })).toBeInTheDocument();
    expect(screen.getByText('A considered place to begin.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start a brief' })).toHaveAttribute('href', '/enquiry');
    expect(screen.getByRole('link', { name: 'View homes' })).toHaveAttribute('href', '/models');
  });
});
