import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminStudio from './AdminStudio';
import { PREVIEW_READY, PREVIEW_REQUEST, PREVIEW_UPDATE } from '@/lib/sitePreview';

const snapshot = { revision: 9, draftRevision: 50, published: {}, draft: { 'about.opening.title': 'Draft About' }, publishedCollections: {}, draftCollections: {}, history: [] };
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
function previewTab() { fireEvent.click(document.getElementById('admin-site-tab')!); }
function contentTab() { fireEvent.click(document.getElementById('admin-content-tab')!); }
function hospitality() {
  fireEvent.click(within(document.querySelector('aside[aria-label="Website page hierarchy"]')!).getByRole('button', { name: /^Hospitality\d+/ }));
  fireEvent.click(screen.getByText('Opening', { exact: true, selector: 'span' }).closest('summary')!);
}
function backgroundField() { return document.getElementById('hospitality.background')!.parentElement!.parentElement!; }
function publishButton(name: string) { return within(document.querySelector('main header')!).getByRole('button', { name }); }
function choice(name: RegExp) { fireEvent.click(within(backgroundField()).getByRole('radio', { name })); }

describe('admin preview lifecycle', () => {
  it('hides Configurators while keeping the remaining Models editors', () => {
    render(<AdminStudio />);
    fireEvent.click(screen.getByText('Models', {exact:true}).closest('summary')!);
    expect(screen.queryByRole('button', {name:/Configurators/})).not.toBeInTheDocument();
    expect(screen.getByRole('button', {name:/Signature models/})).toBeInTheDocument();
    expect(screen.getByRole('button', {name:/Bespoke/})).toBeInTheDocument();
  });
  it('keeps the sole loaded frame through connection and sends current edits after opening its tab', async () => {
    vi.spyOn(globalThis,'fetch').mockResolvedValue({ok:true,json:async()=>snapshot} as Response);
    const view=render(<AdminStudio />);
    expect(view.container.querySelector('iframe')).not.toBeInTheDocument();
    previewTab();
    const initial=view.container.querySelector('iframe')!;
    expect(initial).toHaveAttribute('loading','eager');
    expect(initial).toHaveAttribute('allow','autoplay; fullscreen');
    fireEvent.change(screen.getByLabelText('Admin token'),{target:{value:'local-test-token'}});
    fireEvent.click(screen.getByText('Connect', { exact: true }));
    await screen.findByText('Editor connected.');
    expect(view.container.querySelector('iframe')).toBe(initial);
    fireEvent.click(within(view.container.querySelector('nav')!).getByRole('button',{name:/^About\d+/}));
    expect(view.container.querySelector('iframe')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('About opening',{exact:true}).closest('summary')!);
    fireEvent.change(screen.getByLabelText('Page title'),{target:{value:'Unsaved About preview'}});
    previewTab();
    const frame=view.container.querySelector('iframe')!;
    const post=vi.spyOn(frame.contentWindow!,'postMessage');
    fireEvent.load(frame);
    expect(post).toHaveBeenCalledWith({ type: PREVIEW_REQUEST }, window.location.origin);
    expect(post).toHaveBeenCalledWith(expect.objectContaining({type:PREVIEW_UPDATE,values:expect.objectContaining({'about.opening.title':'Unsaved About preview'})}),window.location.origin);
    post.mockClear();
    fireEvent(window,new MessageEvent('message',{origin:window.location.origin,source:frame.contentWindow,data:{type:PREVIEW_READY}}));
    expect(post).toHaveBeenCalledWith(expect.objectContaining({type:PREVIEW_UPDATE,values:expect.objectContaining({'about.opening.title':'Unsaved About preview'})}),window.location.origin);
    expect(view.container.querySelector('iframe')).toBe(frame);
    post.mockClear();
    fireEvent(window,new MessageEvent('message',{origin:'https://untrusted.example',source:frame.contentWindow,data:{type:PREVIEW_READY}}));
    fireEvent(window,new MessageEvent('message',{origin:window.location.origin,source:window,data:{type:PREVIEW_READY}}));
    expect(post).not.toHaveBeenCalled();
  }, 45000);
  it('starts timeout recovery only while the dedicated preview is visible', async () => {
    vi.useFakeTimers();
    const view=render(<AdminStudio />);
    await act(async()=>{await vi.advanceTimersByTimeAsync(13000);});
    expect(screen.queryByRole('button',{name:'Reload preview'})).not.toBeInTheDocument();
    previewTab();
    const old=view.container.querySelector('iframe')!;
    await act(async()=>{await vi.advanceTimersByTimeAsync(12000);});
    expect(screen.getByRole('button',{name:'Reload preview'})).toBeInTheDocument();
    contentTab();
    expect(screen.queryByRole('button',{name:'Reload preview'})).not.toBeInTheDocument();
    await act(async()=>{await vi.advanceTimersByTimeAsync(13000);});
    previewTab();
    expect(screen.queryByRole('button',{name:'Reload preview'})).not.toBeInTheDocument();
    await act(async()=>{await vi.advanceTimersByTimeAsync(12000);});
    fireEvent.click(screen.getByRole('button',{name:'Reload preview'}));
    const fresh=view.container.querySelector('iframe')!;
    expect(fresh).not.toBe(old);
    fireEvent(window,new MessageEvent('message',{origin:window.location.origin,source:fresh.contentWindow,data:{type:PREVIEW_READY}}));
    await act(async()=>{await vi.advanceTimersByTimeAsync(13000);});
    expect(screen.queryByRole('button',{name:'Reload preview'})).not.toBeInTheDocument();
  });
  it('keeps unsaved Pearl through preview and page switching while disconnected saving stays disabled', () => {
    const fetch=vi.spyOn(globalThis,'fetch');
    const view=render(<AdminStudio />);
    hospitality();
    expect(within(backgroundField()).getByText('Preview only · published content not loaded')).toBeInTheDocument();
    expect(screen.queryByText('Matches live site')).not.toBeInTheDocument();
    choice(/Pearl Iridescent Silk/);
    expect(within(backgroundField()).getByText('Unsaved change · preview only')).toBeInTheDocument();
    expect(within(backgroundField()).getByRole('button', { name: 'Save draft' })).toBeDisabled();
    expect(publishButton('Publish changes')).toBeDisabled();
    expect(screen.getByText('Preview only · not connected')).toBeInTheDocument();
    expect(within(document.querySelector('main header')!).getByRole('link', { name: 'Open published page' })).toHaveAttribute('href', `${window.location.origin}/hospitality`);
    previewTab();
    expect(view.container.querySelectorAll('iframe')).toHaveLength(1);
    const frame=view.container.querySelector('iframe')!;
    const post=vi.spyOn(frame.contentWindow!,'postMessage');
    fireEvent.load(frame);
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: PREVIEW_UPDATE, values: expect.objectContaining({ 'hospitality.background': 'pearl' }) }), window.location.origin);
    contentTab();
    expect(view.container.querySelector('iframe')).not.toBeInTheDocument();
    hospitality();
    expect(within(backgroundField()).getByRole('radio', { name: /Pearl Iridescent Silk/ })).toHaveAttribute('aria-checked','true');
    fireEvent.click(within(document.querySelector('aside[aria-label="Website page hierarchy"]')!).getByRole('button', { name: /^About\d+/ }));
    hospitality();
    expect(within(backgroundField()).getByRole('radio', { name: /Pearl Iridescent Silk/ })).toHaveAttribute('aria-checked','true');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('distinguishes unsaved, privately saved and published choices without publishing later unsaved edits', async () => {
    const connected={...snapshot, published:{'hospitality.background':'forest'}, draft:{}};
    const saved={...connected, draftRevision:51, draft:{'hospitality.background':'pearl'}};
    const published={...saved, revision:10, draftRevision:52, published:{'hospitality.background':'pearl'}, draft:{}};
    const fetch=vi.spyOn(globalThis,'fetch').mockImplementation(async (_url, init) => ({ok:true,json:async()=>init?.method==='PATCH'?saved:init?.method==='PUT'?published:connected}) as Response);
    render(<AdminStudio />);
    fireEvent.change(screen.getByLabelText('Admin token'),{target:{value:'fixture-admin-token'}});
    fireEvent.click(screen.getByRole('button', { name:'Connect' }));
    await screen.findByText('Editor connected.');
    hospitality();
    expect(within(backgroundField()).getByText('Matches published content')).toBeInTheDocument();
    choice(/Pearl Iridescent Silk/);
    expect(within(backgroundField()).getByText('Unsaved change · Save draft')).toBeInTheDocument();
    expect(publishButton('Publish changes')).toBeDisabled();
    fireEvent.click(within(backgroundField()).getByRole('button', { name:'Save draft' }));
    await screen.findByText('Saved draft · not published');
    const save=fetch.mock.calls.find(([,init])=>init?.method==='PATCH')!;
    expect(JSON.parse(save[1]!.body as string)).toEqual({id:'hospitality.background',value:'pearl',revision:9,draftRevision:50});
    expect(save[1]?.headers).toEqual(expect.objectContaining({Authorization:'Bearer fixture-admin-token'}));
    expect(fetch.mock.calls.some(([,init])=>init?.method==='PUT')).toBe(false);
    choice(/Forest green/);
    expect(within(backgroundField()).getByText('Unsaved change · Save draft')).toBeInTheDocument();
    fireEvent.click(publishButton('Publish 1 draft'));
    await screen.findByText(/Published revision 10/);
    const publication=fetch.mock.calls.find(([,init])=>init?.method==='PUT')!;
    expect(JSON.parse(publication[1]!.body as string)).toEqual({revision:9,draftRevision:51});
    expect(within(backgroundField()).getByRole('radio', { name:/Forest green/ })).toHaveAttribute('aria-checked','true');
    expect(within(backgroundField()).getByText('Unsaved change · Save draft')).toBeInTheDocument();
    choice(/Pearl Iridescent Silk/);
    expect(within(backgroundField()).getByText('Matches published content')).toBeInTheDocument();
  });
});
