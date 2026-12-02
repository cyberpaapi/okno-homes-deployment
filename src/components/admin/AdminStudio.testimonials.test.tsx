import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminStudio from './AdminStudio';
import ForzaExperience from '@/components/models/ForzaExperience';
import { adminPages } from '@/data/adminContent';
import { signatureBaseModels, signatureModelDefaults, signaturePlanDefaults } from '@/lib/signatureCollections';
import { initialTestimonialItems, testimonialCollectionId } from '@/lib/testimonialCollections';
import { typographyBindings, typographyCss } from '@/lib/typography';

const cms = vi.hoisted(() => ({ values: {} as Record<string, string> }));
const upload = vi.hoisted(() => vi.fn(async () => ({ url: '/assets/projects/real-v1/lakewood-01.webp' })));
vi.mock('@/components/admin/uploadMedia', () => ({ uploadMedia: upload }));
vi.mock('@/lib/useSiteContent', () => ({ useSiteContentMap: () => cms.values, useSiteCollectionsMap: () => ({}), useSiteCollection: (_id: string, fallback: unknown) => fallback }));

beforeEach(() => {
  cms.values = {}; upload.mockClear();
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })));
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ revision: 1, draftRevision: 0, published: {}, draft: {}, publishedCollections: {}, draftCollections: {}, history: [] }) }));
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); document.documentElement.removeAttribute('data-site-typography'); });

function navigate(name: string) {
  const hierarchy = document.querySelector('aside[aria-label="Website page hierarchy"]')!;
  fireEvent.click(within(hierarchy).getByRole('button', { name: new RegExp(`^${name}\\d+`) }));
}
function control(id: string) {
  const field = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  expect(field, `Missing editor control ${id}`).not.toBeNull();
  return field;
}
function latestPreview(title = 'Testimonials draft site preview', field?: { id: string; value: string }) {
  fireEvent.click(document.getElementById('admin-site-tab')!);
  const frame = screen.getByTitle(title) as HTMLIFrameElement;
  const post = vi.spyOn(frame.contentWindow!, 'postMessage');
  fireEvent.load(frame);
  const messages = [...post.mock.calls].reverse();
  if (field) {
    expect(messages[0]?.[1]).toBe(new URL(frame.src).origin);
    expect(messages[0]?.[0].values[field.id]).toBe(field.value);
  }
  const latest = [...post.mock.calls].reverse().find(([message]) => message.type === 'OKNO_CMS_PREVIEW')?.[0] as { values: Record<string, string>; collections: Record<string, typeof initialTestimonialItems> };
  fireEvent.click(document.getElementById('admin-content-tab')!);
  return latest;
}

describe('Testimonials content studio', () => {
  it('offers mapped page copy, disclosure choice, six review records and only real typography roles', () => {
    render(<AdminStudio />); navigate('Testimonials');
    expect(document.querySelector('[data-admin-studio]')).toHaveAttribute('data-admin-page', 'testimonials');
    expect(control('testimonials.heading')).toHaveValue('Testimonials');
    expect(control('testimonials.read-label')).toHaveValue('Read the stories');
    expect(screen.getByText('Envelope introduction')).toBeInTheDocument();
    expect(screen.getByText('Letters and photo postcards')).toBeInTheDocument();
    expect(screen.getByText('The first three reviews become envelope letters that flip into a layered postcard deck. Scroll or use Previous and Next to read every review in collection order. Reorder the collection to change both.')).toBeInTheDocument();
    expect(control('testimonials.closing.enquiry-label')).toHaveValue('Talk to OKNO');
    expect(control('testimonials.disclosure.visibility')).toHaveRole('radiogroup');
    expect(control('testimonials.disclosure.visibility')).toHaveAccessibleName('Preview/demo notice on published testimonials');
    expect(screen.getByText('Preview/demo notice on website')).toBeInTheDocument();
    expect(within(control('testimonials.disclosure.visibility')).getByRole('radio', { name: 'Shown' })).toHaveAttribute('aria-checked', 'true');
    expect(document.querySelectorAll('input[id^="testimonials.reviews-"][id$="-name"]')).toHaveLength(6);
    expect(control('testimonials.reviews-weekend-retreat-quote')).toHaveRole('textbox');
    expect(control('testimonials.reviews-weekend-retreat-quote').tagName).toBe('TEXTAREA');
    expect(control('typography.section.testimonials.reviews.body-size')).toHaveRole('spinbutton');
    expect(document.getElementById('typography.section.testimonials.reviews.display-size')).toBeNull();
    expect(screen.getByText('Add review', { selector: 'button' })).toBeDisabled();
  });
  it('previews every envelope and closing text field through the exact testimonial frame', async () => {
    render(<AdminStudio passwordless />);
    await act(async () => {});
    navigate('Testimonials');
    const page = adminPages.find(page => page.id === 'testimonials')!;
    for (const field of page.sections.flatMap(section => section.fields).filter(field => field.kind === 'text')) {
      const updated = `Edited ${field.label}`;
      fireEvent.change(control(field.id), { target: { value: updated } });
      expect(latestPreview('Testimonials draft site preview', { id: field.id, value: updated }).values[field.id]).toBe(updated);
    }
    expect(vi.mocked(fetch).mock.calls.every(([, options]) => !options?.method || options.method === 'GET')).toBe(true);
  });
  it('edits review content, uploads an image and previews the disclosure choice through existing controls', async () => {
    render(<AdminStudio passwordless />);
    await act(async () => {});
    expect(screen.getByText('Editor connected.')).toBeInTheDocument();
    navigate('Testimonials');
    const quote = control('testimonials.reviews-weekend-retreat-quote');
    fireEvent.change(quote, { target: { value: 'An edited fixture quote.' } });
    fireEvent.change(control('testimonials.reviews-weekend-retreat-name'), { target: { value: 'Fixture name' } });
    fireEvent.change(control('testimonials.reviews-weekend-retreat-locationLine1'), { target: { value: 'Fixture town' } });
    fireEvent.change(control('testimonials.reviews-weekend-retreat-locationLine2'), { target: { value: 'Fixture district' } });
    fireEvent.change(control('testimonials.reviews-weekend-retreat-imageAlt'), { target: { value: 'Fixture image description' } });
    expect(latestPreview().collections[testimonialCollectionId][0].fields).toMatchObject({ quote: 'An edited fixture quote.', name: 'Fixture name', locationLine1: 'Fixture town', locationLine2: 'Fixture district', imageAlt: 'Fixture image description' });
    const item = control('testimonials.reviews-weekend-retreat-quote').closest('details')!;
    item.open = true;
    const imageInput = item.querySelector('input[type="file"]')!;
    await act(async () => { fireEvent.change(imageInput, { target: { files: [new File(['fixture'], 'house.webp', { type: 'image/webp' })] } }); });
    expect(upload).toHaveBeenCalledOnce();
    expect(control('testimonials.reviews-weekend-retreat-image')).toHaveValue('/assets/projects/real-v1/lakewood-01.webp');
    const disclosure = control('testimonials.disclosure.visibility');
    fireEvent.click(within(disclosure).getByRole('radio', { name: 'Hidden' }));
    expect(latestPreview().values['testimonials.disclosure.visibility']).toBe('hidden');
    const restoredDisclosure = control('testimonials.disclosure.visibility');
    fireEvent.click(within(restoredDisclosure).getByRole('radio', { name: 'Shown' }));
    expect(latestPreview().values['testimonials.disclosure.visibility']).toBe('shown');
    expect(vi.mocked(fetch).mock.calls.every(([, options]) => !options?.method || options.method === 'GET')).toBe(true);
  });
  it('adds, removes, undoes and reorders review records without saving canonical content', async () => {
    render(<AdminStudio passwordless />);
    await act(async () => {});
    navigate('Testimonials');
    const item = control('testimonials.reviews-weekend-retreat-quote').closest('details')!;
    item.open = true;
    fireEvent.click(within(item).getByRole('button', { name: 'Move down' }));
    expect(latestPreview().collections[testimonialCollectionId].slice(0, 2).map(item => item.id)).toEqual(['family-space', 'weekend-retreat']);
    const movedItem = control('testimonials.reviews-weekend-retreat-quote').closest('details')!;
    movedItem.open = true;
    fireEvent.click(within(movedItem).getByRole('button', { name: 'Move up' }));
    expect(latestPreview().collections[testimonialCollectionId].slice(0, 3).map(item => item.id)).toEqual(initialTestimonialItems.slice(0, 3).map(item => item.id));
    const restoredItem = control('testimonials.reviews-weekend-retreat-quote').closest('details')!;
    restoredItem.open = true;
    fireEvent.click(within(restoredItem).getByRole('button', { name: 'Duplicate' }));
    expect(latestPreview().collections[testimonialCollectionId].slice(0, 3).map(item => item.id)).toEqual(['weekend-retreat', 'weekend-retreat-copy', 'family-space']);
    const duplicated = control('testimonials.reviews-weekend-retreat-copy-quote').closest('details')!;
    duplicated.open = true;
    fireEvent.click(within(duplicated).getByRole('button', { name: 'Remove' }));
    const originalItem = control('testimonials.reviews-weekend-retreat-quote').closest('details')!;
    originalItem.open = true;
    fireEvent.click(within(originalItem).getByRole('button', { name: 'Remove' }));
    expect(document.getElementById('testimonials.reviews-weekend-retreat-name')).toBeNull();
    fireEvent.click(screen.getByText('Undo', { selector: 'button' }));
    expect(control('testimonials.reviews-weekend-retreat-name')).toHaveValue(initialTestimonialItems[0].fields.name);
    fireEvent.click(screen.getByText('Add review', { selector: 'button' }));
    expect(control('testimonials.reviews-new-review-name')).toHaveValue('');
    expect(latestPreview().collections[testimonialCollectionId]).toHaveLength(7);
    expect(vi.mocked(fetch).mock.calls.every(([, options]) => !options?.method || options.method === 'GET')).toBe(true);
  });
  it('restores all nine plan typography editors without scalar duplicates or unsupported roles', () => {
    const editor = render(<AdminStudio />);
    navigate('Signature models');
    const controls = Array.from(editor.container.querySelectorAll<HTMLInputElement>('input[id^="typography.section.signature."][id$=".caption-size"]')).filter(input => /-plan-\d+\.caption-size$/.test(input.id));
    expect(controls).toHaveLength(9);
    expect(editor.container.querySelector('[id^="models.signature.forza.variant-"]')).toBeNull();
    expect(document.getElementById('typography.section.signature.forza-plan-1.body-size')).toBeNull();
    const field = control('typography.section.signature.forza-plan-1.caption-size');
    expect(field).toHaveAccessibleName('Small text · desktop font size (px)');
  });
  it('previews an edited supported plan size through a connected isolated roster', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ revision: 1, draftRevision: 0, published: {}, draft: {}, publishedCollections: { 'signature.models': signatureModelDefaults.filter(model => model.id === 'forza'), 'signature.plans': signaturePlanDefaults().filter(plan => plan.fields.modelId === 'forza') }, draftCollections: {}, history: [] }) }));
    render(<AdminStudio passwordless />);
    await act(async () => {});
    navigate('Signature models');
    const field = control('typography.section.signature.forza-plan-1.caption-size');
    fireEvent.change(field, { target: { value: '26' } });
    cms.values = latestPreview('Signature models draft site preview').values;
    expect(cms.values['typography.section.signature.forza-plan-1.caption-size']).toBe('26');
  });
  it('applies the restored plan caption setting to the actual public Signature plan node', () => {
    cms.values = { 'typography.section.signature.forza-plan-1.caption-size': '26' };
    document.documentElement.setAttribute('data-site-typography', '');
    const publicView = render(<><style>{typographyCss(cms.values, typographyBindings(adminPages).filter(binding => binding.scope === 'signature.forza-plan-1'))}</style><ForzaExperience models={signatureBaseModels} /></>);
    const consumer = publicView.container.querySelector('[data-type-section="signature.forza-plan-1"]')!;
    expect(consumer).not.toBeNull();
    expect(getComputedStyle(consumer).getPropertyValue('--type-size-caption')).toBe('26px');
  });
});
