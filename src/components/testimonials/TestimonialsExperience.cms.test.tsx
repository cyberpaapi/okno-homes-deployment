import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentType, ReactNode } from 'react';
import type { ContentItem } from '@/lib/contentCollections';
import { adminPages } from '@/data/adminContent';
import { initialTestimonialItems, testimonialCollectionId, testimonialDisclosureId } from '@/lib/testimonialCollections';

vi.mock('@/components/projects/21st/SilkBackground', () => ({
  SilkBackground: ({ maxPixels, fps, interactive }: { maxPixels: number; fps: number; interactive: boolean }) => <canvas data-testid="silk-background" data-max-pixels={maxPixels} data-fps={fps} data-interactive={String(interactive)} />,
}));
vi.mock('@/components/Header/Header', () => ({ default: () => <header>Site navigation</header> }));
vi.mock('@/components/ui/SubtleAction', () => ({ SubtleLink: ({ children, href, className, ...rest }: { children: ReactNode; href: string; className?: string }) => <a href={href} className={className} {...rest}>{children}</a> }));
const publication = vi.hoisted(() => ({ revision: 0, published: {} as Record<string, string>, publishedCollections: {} as Record<string, ContentItem[]> }));
vi.mock('@/lib/publicContent', () => ({ readPublicContent: vi.fn(async () => publication) }));
const parentDescriptor = Object.getOwnPropertyDescriptor(window, 'parent')!;
const locationDescriptor = Object.getOwnPropertyDescriptor(window, 'location')!;
let Page: ComponentType<{ initialItems?: ContentItem[]; initialValues?: Record<string, string> }>;
const region = () => screen.getByRole('region', { name: 'Testimonial stories' });
beforeEach(async () => {
  vi.resetModules(); vi.useFakeTimers();
  publication.revision = 0; publication.published = {}; publication.publishedCollections = {};
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 200, ok: true, json: async () => publication }));
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({ matches: query.includes('prefers-reduced-motion'), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })));
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  Page = (await import('./TestimonialsExperience')).default;
});
afterEach(() => {
  cleanup();
  Object.defineProperty(window, 'parent', parentDescriptor); Object.defineProperty(window, 'location', locationDescriptor);
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers();
});
function embed() {
  const parent = { postMessage: vi.fn() };
  Object.defineProperty(window, 'parent', { configurable: true, value: parent });
  Object.defineProperty(window, 'location', { configurable: true, value: new URL('http://127.0.0.1:3134/testimonials') });
  return parent;
}
function preview(parent: ReturnType<typeof embed>, values: Record<string, string>, items: ContentItem[], origin = 'http://127.0.0.1:3140', source: unknown = parent) {
  act(() => window.dispatchEvent(new MessageEvent('message', { source: source as Window, origin, data: { type: 'OKNO_CMS_PREVIEW', values, collections: { [testimonialCollectionId]: items } } })));
}
const loaded = async () => { await act(async () => {}); };

describe('Envelope testimonial CMS consumers', () => {
  it('connects every registered testimonial text field and section to the public page editor', async () => {
    const page = adminPages.find(page => page.id === 'testimonials')!;
    const fields = page.sections.flatMap(section => section.fields).filter(field => field.kind === 'text');
    const values = Object.fromEntries(fields.map((field, index) => [field.id, `Edited testimonial field ${index}`]));
    render(<Page initialValues={values} />); await loaded();
    for (const field of fields) {
      const consumer = document.querySelector(`[data-type-field="${field.id}"]`);
      expect(consumer, `Missing editor consumer for ${field.id}`).not.toBeNull();
      expect(consumer).toHaveTextContent(values[field.id]);
    }
    for (const section of page.sections) expect(document.querySelector(`[data-type-section="testimonials.${section.id}"]`), `Missing section ${section.id}`).not.toBeNull();
  });

  it('retains stable collection ordering after a trusted editor reorder', async () => {
    const parent = embed(); render(<Page />); await loaded();
    const reordered = [initialTestimonialItems[4], initialTestimonialItems[0], initialTestimonialItems[2]];
    preview(parent, {}, reordered);
    const stories = within(region()).getAllByRole('listitem');
    expect(stories).toHaveLength(3);
    reordered.forEach((item, index) => expect(stories[index]).toHaveTextContent(item.fields.name));
  });

  it('seeds SSR from published values and preserves explicit empty reviews and preview robots metadata', async () => {
    publication.published = { 'testimonials.heading': 'Published stories', [testimonialDisclosureId]: 'hidden' };
    publication.publishedCollections = { [testimonialCollectionId]: [] };
    const { default: route, metadata } = await import('@/app/testimonials/page');
    const element = await route();
    expect(element.props.initialItems).toEqual([]); expect(element.props.initialValues).toEqual(publication.published);
    render(element); await loaded();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Published stories');
    expect(within(region()).queryAllByRole('listitem')).toHaveLength(0);
    expect(document.querySelector('[data-type-section="testimonials.disclosure"]')).toBeNull();
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it('updates trusted draft copy, reviews, photos, disclosure and closing links without a public write', async () => {
    const parent = embed(); render(<Page />); await loaded();
    expect(parent.postMessage).toHaveBeenCalledWith({ type: 'OKNO_CMS_PREVIEW_READY' }, 'http://127.0.0.1:3134');
    expect(within(region()).getAllByRole('listitem')).toHaveLength(6);
    const updated = [{ id: 'approved-review', fields: { quote: 'A real fixture quote', name: 'Approved fixture name', locationLine1: 'Town', locationLine2: 'District', image: '/assets/projects/real-v1/lakewood-01.webp', imageAlt: 'Fixture house' } }];
    preview(parent, { 'testimonials.heading': 'Your stories', 'testimonials.introduction': 'Edited introduction', 'testimonials.closing.heading': 'Start a brief', 'testimonials.closing.body': 'Edited invitation', 'testimonials.closing.enquiry-label': 'Enquire now', 'testimonials.closing.models-label': 'View models', [testimonialDisclosureId]: 'hidden' }, updated);
    expect(screen.getByRole('heading', { level: 1, name: 'Your stories' })).toBeInTheDocument();
    expect(screen.getByText('Edited introduction')).toBeInTheDocument();
    expect(region().querySelector('blockquote')).toHaveTextContent('A real fixture quote');
    expect(region().querySelector('figcaption')).toHaveTextContent('Approved fixture name');
    expect(within(region()).getByRole('img', { name: 'Fixture house' })).toBeInTheDocument();
    expect(region()).toHaveTextContent('Town'); expect(region()).toHaveTextContent('District');
    expect(screen.getByRole('link', { name: 'Enquire now' })).toHaveAttribute('href', '/enquiry');
    expect(screen.getByRole('link', { name: 'View models' })).toHaveAttribute('href', '/models');
    expect(document.querySelector('[data-type-section="testimonials.disclosure"]')).toBeNull();
    preview(parent, { [testimonialDisclosureId]: 'shown', 'testimonials.disclosure.copy': 'Edited disclosure' }, updated);
    expect(screen.getByText('Edited disclosure')).toHaveAttribute('data-type-section', 'testimonials.disclosure');
    for (const [url, options] of vi.mocked(fetch).mock.calls) { expect(String(url)).toContain('/api/site-content?since='); expect(options?.method ?? 'GET').toBe('GET'); }
  });

  it('rejects untrusted origins and messages from a window other than the editor parent', async () => {
    const parent = embed(); render(<Page />); await loaded();
    preview(parent, { 'testimonials.heading': 'Untrusted heading' }, [], 'https://untrusted.example');
    preview(parent, { 'testimonials.heading': 'Wrong source heading' }, [], 'http://127.0.0.1:3140', window);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Testimonials');
    expect(within(region()).getAllByRole('listitem')).toHaveLength(6);
  });

  it('ignores drafts outside an embedded admin and consumes subsequent public revisions', async () => {
    publication.published = { 'testimonials.heading': 'Public heading' };
    publication.publishedCollections = { [testimonialCollectionId]: initialTestimonialItems.slice(0, 2) };
    render(<Page />); await loaded();
    act(() => window.dispatchEvent(new MessageEvent('message', { source: window, origin: window.location.origin, data: { type: 'OKNO_CMS_PREVIEW', values: { 'testimonials.heading': 'Private heading' }, collections: { [testimonialCollectionId]: [] } } })));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Public heading');
    expect(within(region()).getAllByRole('listitem')).toHaveLength(2);
    publication.revision = 1; publication.published = { 'testimonials.heading': 'New public heading' };
    publication.publishedCollections = { [testimonialCollectionId]: initialTestimonialItems.slice(2, 3) };
    await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('New public heading');
    expect(within(region()).getAllByRole('listitem')).toHaveLength(1);
    expect(region()).toHaveTextContent(initialTestimonialItems[2].fields.name);
    expect(within(region()).queryByText(initialTestimonialItems[0].fields.name)).toBeNull();
  });

  it('updates removals, empty and incomplete records without stale or borrowed customer data', async () => {
    const parent = embed(); render(<Page />); await loaded();
    preview(parent, {}, initialTestimonialItems.slice(0, 1)); expect(within(region()).getAllByRole('listitem')).toHaveLength(1);
    preview(parent, {}, []); expect(within(region()).queryAllByRole('listitem')).toHaveLength(0);
    expect(within(region()).queryByText(initialTestimonialItems[0].fields.name)).toBeNull();
    preview(parent, {}, [{ id: 'incomplete', fields: { name: 'Draft only' } }]);
    expect(region()).toHaveTextContent('Draft only');
    expect(within(region()).queryByRole('img')).toBeNull();
    expect(region()).not.toHaveTextContent(initialTestimonialItems[0].fields.quote);
  });

  it('connects registered page, review and attribution typography choices to rendered consumers', async () => {
    render(<Page initialValues={{ 'typography.section.testimonials.introduction.heading-font': 'govandi', 'typography.section.testimonials.reviews.body-font': 'system', 'typography.section.testimonials.reviews.heading-font': 'kento', 'typography.section.testimonials.reviews.highlight-font': 'govandi' }} />); await loaded();
    expect(document.querySelector('[data-type-section="testimonials.introduction"]')).toHaveStyle({ '--testimonial-heading-font': 'var(--okno-font-govandi)' });
    expect(document.querySelector('[data-type-section="testimonials.reviews"]')).toHaveStyle({ '--testimonial-body-font': 'Arial, Helvetica, sans-serif', '--testimonial-heading-font': 'var(--okno-font-kento)', '--testimonial-highlight-font': 'var(--okno-font-govandi)' });
    expect(region().querySelector('blockquote')).toHaveTextContent(initialTestimonialItems[0].fields.quote);
    expect(region().querySelector('figcaption')).toHaveTextContent(initialTestimonialItems[0].fields.name);
  });
});
