"use client";

import { useId, useState } from "react";
import dynamic from 'next/dynamic';
import Image from "next/image";
import { ArrowDown, ArrowUp, Plus, Trash2, UploadCloud } from "lucide-react";
import type { ContentItem } from "@/lib/contentCollections";
import { parseSignatureFeatures, parseSignatureGallery } from "@/lib/signatureCollections";
import { configuratorZones, configuratorFinishes, resolveConfigurator, canConfigureModel } from "@/lib/configuratorSettings";
import styles from "./SignatureModelPanel.module.css";
const ModelSetupPreview = dynamic(() => import('./ModelSetupPreview'), { ssr: false });

type Props = {
  model: ContentItem;
  roster?: ContentItem[];
  siteOrigin?: string | null;
  plans: ContentItem[];
  builtIn: boolean;
  disabled: boolean;
  contentReady?: boolean;
  onModelChange: (model: ContentItem) => void;
  onModelIdChange: (id: string) => boolean;
  onRemoveModel: () => void;
  onMoveModel: (direction: -1 | 1) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onPlansChange: (plans: ContentItem[]) => void;
  onUpload: (file: File, rotation?: boolean) => Promise<{ url: string; detailUrl?: string; posterUrl?: string }>;
};

// Uses the documented 21st.dev accordion, field and button adaptations already
// used throughout the Content Studio; the nesting follows the public model order.
export default function SignatureModelPanel({ model, roster = [], siteOrigin, plans, builtIn, disabled, contentReady = true, onModelChange, onModelIdChange, onRemoveModel, onMoveModel, canMoveUp, canMoveDown, onPlansChange, onUpload }: Props) {
  const controlId = useId();
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState("");
  const [draftId, setDraftId] = useState(model.id);
  const [previewOpen, setPreviewOpen] = useState(false);
  const settings = resolveConfigurator(model, roster);
  const configureAvailable = canConfigureModel(model, roster);
  const editingDisabled = disabled || Boolean(uploading);
  const mediaMode = model.fields.mediaMode || (builtIn ? "video" : "image");
  const library = [...roster, ...['forza', 'kray', 'tengo'].filter(id => !roster.some(item => item.id === id)).map(id => ({ id, fields: { name: id.charAt(0).toUpperCase() + id.slice(1) } }))].filter(item => item.id !== model.id && resolveConfigurator({ ...model, fields: { ...model.fields, configuratorSource: item.id, configuratorModel: '', configuratorMode: 'auto', configureVisibility: 'auto' } }, roster));
  const features = parseSignatureFeatures(model.fields.features);
  const gallery = parseSignatureGallery(model.fields.gallery);
  const setField = (key: string, value: string) => onModelChange({ ...model, fields: { ...model.fields, [key]: value } });
  const setFeatures = (next: typeof features) => setField("features", JSON.stringify(next));
  const setGallery = (next: typeof gallery) => setField("gallery", JSON.stringify(next));
  const previewable = (value?: string) => Boolean(value?.startsWith("/") && !value.startsWith("//"));
  const updatePlan = (id: string, key: string, value: string) => onPlansChange(plans.map(plan => plan.id === id ? { ...plan, fields: { ...plan.fields, [key]: value } } : plan));
  const addPlan = () => {
    let number = plans.length + 1;
    while (plans.some(plan => plan.id === `${model.id}-plan-${number}`)) number++;
    onPlansChange([...plans, { id: `${model.id}-plan-${number}`, fields: { modelId: model.id, name: "New plan", area: "Area on request", price: "Price on request", spaces: "Spaces on request" } }]);
  };
  const upload = async (key: string, file?: File, rotation = false, galleryIndex = -1) => {
    if (!file) return;
    const isModel = key === "configuratorModel";
    if (isModel && /\.glb$/i.test(file.name)) file = new File([file], file.name, { type: "model/gltf-binary" });
    const isVideo = rotation || key === "detailFilm";
    if (!(isModel ? file.type === "model/gltf-binary" : isVideo ? ["video/mp4", "video/webm"].includes(file.type) : ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"].includes(file.type))) { setError("Choose a GLB model, supported image, MP4 or WebM file."); return; }
    setError(""); setUploading(galleryIndex < 0 ? key : `gallery-${galleryIndex}`);
    try {
      const result = await onUpload(file, rotation);
      if (galleryIndex >= 0) setGallery(gallery.map((item, index) => index === galleryIndex ? { ...item, image: result.url } : item));
      else onModelChange({ ...model, fields: { ...model.fields, [key]: result.url,
        ...(isModel ? { configuratorSource: '', configuratorMode: 'auto', configuratorScale: '1', configureVisibility: 'auto', ...Object.fromEntries(configuratorZones.map(([zone]) => [`meshes_${zone}`, ''])) } : {}),
        ...(rotation ? { mediaMode: 'video' } : {}),
        ...(rotation && result.detailUrl ? { detailFilm: result.detailUrl } : {}),
        ...(rotation && result.posterUrl ? { poster: result.posterUrl } : {}),
      } });
    } catch (cause) { setError((cause as Error).message); }
    finally { setUploading(""); }
  };
  return <div className={styles.root}>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <p className={styles.note}>Arrange this model in the Signature grid, choose its opening image or existing film, and edit the Explore content below. Image-only models can be published before a 3D model is available.</p>
    <div className={styles.row}><button type="button" disabled={editingDisabled || !canMoveUp} onClick={() => onMoveModel(-1)}><ArrowUp size={14}/> Move up</button><button type="button" disabled={editingDisabled || !canMoveDown} onClick={() => onMoveModel(1)}><ArrowDown size={14}/> Move down</button><button type="button" disabled={editingDisabled} className={styles.remove} onClick={onRemoveModel}><Trash2 size={14} /> Remove {model.fields.name || model.id} from Signature</button></div>
    {contentReady && <>
    <details className={styles.inner}><summary>Collection grid</summary><div className={styles.body}>
      <p className={styles.note}>Move up and Move down set the grid order. Hidden models are omitted from the collection grid; their images and content are retained.</p>
      <label>Show in collection grid<select value={model.fields.gridVisibility || "shown"} disabled={editingDisabled} onChange={event => setField("gridVisibility", event.target.value)}><option value="shown">Shown</option><option value="hidden">Hidden</option></select></label>
      <label>Grid image description<input value={model.fields.gridImageAlt || ""} placeholder={model.fields.posterAlt || `${model.fields.name || model.id} exterior`} disabled={editingDisabled} onChange={event => setField("gridImageAlt", event.target.value)} /><small>Describe the model and view. Leave blank to use the opening poster description.</small></label>
      <div className={styles.mediaField}>
        <label htmlFor={`${controlId}-gridImage-path`}>Grid selection image</label><input id={`${controlId}-gridImage-path`} value={model.fields.gridImage || ""} placeholder={model.fields.poster || "Use the opening poster"} disabled={editingDisabled} onChange={event => setField("gridImage", event.target.value)} />
        {previewable(model.fields.gridImage || model.fields.poster) && <Image className={styles.preview} src={model.fields.gridImage || model.fields.poster} alt={model.fields.gridImageAlt || model.fields.posterAlt || "Grid image preview"} width={260} height={145} unoptimized />}
        <label htmlFor={`${controlId}-gridImage-upload`} className={styles.upload}><UploadCloud size={14} aria-hidden="true"/><span aria-hidden="true">{uploading === "gridImage" ? "Uploading…" : "Replace grid image"}</span><span className={styles.srOnly}>Upload grid selection image for {model.fields.name || model.id}</span><input id={`${controlId}-gridImage-upload`} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" disabled={editingDisabled} onChange={event => { void upload("gridImage", event.target.files?.[0]); event.target.value = ""; }} /></label>
        <small>Leave the image path blank to use this model’s opening poster. Replacing this image does not replace the hero.</small>
      </div>
    </div></details>
    <details className={styles.inner}><summary>Opening, rotation and Explore</summary><div className={styles.body}>
      {!builtIn && <label>Stable model ID<input value={draftId} disabled={editingDisabled} maxLength={80} onChange={event => setDraftId(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g,"-"))} onBlur={() => { if (!draftId || !onModelIdChange(draftId)) { setDraftId(model.id); setError("Choose a unique, nonempty model ID."); } else setError(""); }} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} /><small>Used in the Models page, configurator and enquiry links. Choose it before publishing; changing it later may break saved links.</small></label>}
      {([['name','Model name'],['posterAlt','Poster description'],['exploreAction','Explore button text']] as const).map(([key,label]) => <label key={key}>{label}<input value={model.fields[key] || ""} disabled={editingDisabled} onChange={event => setField(key,event.target.value)} /></label>)}
      <label>Opening media<select value={mediaMode} disabled={editingDisabled} onChange={event => setField("mediaMode", event.target.value)}><option value="image">Hero image only</option><option value="video">Existing rotation video</option></select><small>Image-only pages keep Explore and plan selection. Rotation videos are optional; stored video paths are retained when switching to an image.</small></label>
      {([['poster','Opening poster',false], ...(mediaMode === "video" ? [['orbitFilm','Rotation master video',true],['detailFilm','Explore detail video',false]] as const : [])] as const).map(([key,label,rotation]) => <div className={styles.mediaField} key={key}>
        <label htmlFor={`${controlId}-${key}-path`}>{label}</label><input id={`${controlId}-${key}-path`} value={model.fields[key] || ""} disabled={editingDisabled} onChange={event => setField(key,event.target.value)} />
        {previewable(model.fields[key]) && (key === 'poster' ? <Image className={styles.preview} src={model.fields[key]} alt={model.fields.posterAlt || "Opening poster preview"} width={260} height={145} unoptimized /> : <video className={styles.preview} src={model.fields[key]} controls muted preload="none" aria-label={`${label} preview`} />)}
        <label htmlFor={`${controlId}-${key}-upload`} className={styles.upload}><UploadCloud size={14} aria-hidden="true"/><span aria-hidden="true">{uploading === key ? 'Uploading…' : 'Replace media'}</span><span className={styles.srOnly}>Upload {label.toLowerCase()} for {model.fields.name || model.id}</span><input id={`${controlId}-${key}-upload`} type="file" accept={key === 'poster' ? 'image/jpeg,image/png,image/webp,image/avif,image/gif' : 'video/mp4,video/webm'} disabled={editingDisabled} onChange={event => { void upload(key,event.target.files?.[0],rotation); event.target.value=''; }} /></label>
      </div>)}
    </div></details>
    <details className={styles.inner}><summary>Story cards</summary><div className={styles.body}>
      <p className={styles.note}>Add up to three optional cards using confirmed model details. Complete each card’s heading and description before publishing, or remove unused cards. An image-only page can have no story cards.</p>
      {features.map((feature,index) => <div className={styles.subcard} key={index} role="group" aria-label={`Story card ${index+1}`}>
        <div className={styles.row}><strong>Card {index+1}</strong><button type="button" disabled={editingDisabled} aria-label={`Remove story card ${index+1}`} onClick={() => setFeatures(features.filter((_,position) => position !== index))}><Trash2 size={14} aria-hidden="true"/> Remove card</button></div>
        <label>Heading<input value={feature.title} disabled={editingDisabled} onChange={event => setFeatures(features.map((item,position) => position === index ? { ...item, title:event.target.value } : item))} /></label>
        <label>Description<textarea rows={3} value={feature.copy} disabled={editingDisabled} onChange={event => setFeatures(features.map((item,position) => position === index ? { ...item, copy:event.target.value } : item))} /></label>
      </div>)}
      <button type="button" disabled={editingDisabled || features.length >= 3} onClick={() => setFeatures([...features,{ title:"", copy:"" }])}><Plus size={14} aria-hidden="true"/> Add story card</button>
    </div></details>
    <details className={styles.inner}><summary>Explore preview images · {gallery.length}</summary><div className={styles.body}>
      <p className={styles.note}>These views appear inside Explore. An image-only model can use its opening poster until additional views are available.</p>
      {gallery.map((image,index) => <div className={styles.subcard} key={image.id}><div className={styles.row}><strong>Image {index+1}</strong><button type="button" disabled={editingDisabled} onClick={() => setGallery(gallery.filter((_,position) => position !== index))}><Trash2 size={14}/> Remove</button></div>
        {([['label','Image button text'],['image','Image path'],['alt','Image description']] as const).map(([key,label]) => <label key={key}>{label}<input value={image[key]} disabled={editingDisabled} onChange={event => setGallery(gallery.map((item,position) => position === index ? { ...item, [key]:event.target.value } : item))} /></label>)}
        {previewable(image.image) && <Image className={styles.preview} src={image.image} alt={image.alt || 'Preview image'} width={260} height={145} unoptimized />}
        <label htmlFor={`${controlId}-gallery-${index}-upload`} className={styles.upload}><UploadCloud size={14} aria-hidden="true"/><span aria-hidden="true">{uploading === `gallery-${index}` ? 'Uploading…' : 'Replace image'}</span><span className={styles.srOnly}>Upload preview image {index + 1} for {model.fields.name || model.id}</span><input id={`${controlId}-gallery-${index}-upload`} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" disabled={editingDisabled} onChange={event => { void upload('image',event.target.files?.[0],false,index); event.target.value=''; }} /></label>
      </div>)}
      <button type="button" disabled={editingDisabled || gallery.length >= 50} onClick={() => setGallery([...gallery,{ id:`${model.id}-image-${Date.now()}`,label:'New view',image:model.fields.poster || '',alt:`${model.fields.name || model.id} view` }])}><Plus size={14}/> Add preview image</button>
    </div></details>
    <details className={styles.inner}><summary>3D configurator and walkthrough · optional</summary><div className={styles.body}>
      <label>Configure button<select value={model.fields.configureVisibility || "auto"} disabled={editingDisabled} onChange={event => setField("configureVisibility", event.target.value)}><option value="auto">Show when a valid 3D model is available</option><option value="hidden">Hidden</option></select><small>Controls Configure in the model opening and Explore. Adding or linking a GLB selects the automatic option; you can hide the button again before saving.</small></label>
      <p className={styles.note}>Add a GLB now or later. Image-only models can be published without one. A valid 3D model enables the optional Configure button; check scale, surface mapping and materials in the preview before publishing.</p>
      <label>Link an existing 3D model<select value={model.fields.configuratorSource || ''} disabled={editingDisabled} onChange={event => onModelChange({ ...model, fields: { ...model.fields, configuratorSource: event.target.value, configuratorModel: '', configuratorMode: 'auto', configureVisibility: 'auto' } })}><option value="">{builtIn ? "This house’s own model / upload a new GLB" : "Choose a model or upload a GLB below"}</option>{library.map(item => <option key={item.id} value={item.id}>{item.fields.name || item.id}</option>)}</select><small>Linked houses share geometry and mapping. Choose the same house geometry, then review scale and surfaces. Starting finishes can be overridden for this house.</small></label>
      <label>3D experience<select value={model.fields.configuratorMode || "auto"} disabled={editingDisabled} onChange={event => setField("configuratorMode",event.target.value)}><option value="auto">Walkthrough configurator</option>{(builtIn || model.fields.configuratorMode === "legacy") && <option value="legacy">Previous viewer</option>}</select></label>
      <div className={styles.mediaField}>
        <label htmlFor={`${controlId}-configuratorModel-path`}>3D house GLB</label><input id={`${controlId}-configuratorModel-path`} value={model.fields.configuratorModel || ""} placeholder={builtIn ? "Use the supplied model" : "Upload or enter a local .glb path"} disabled={editingDisabled || Boolean(model.fields.configuratorSource)} onChange={event => setField("configuratorModel",event.target.value)} /><small>Self-contained GLB, up to 100 MB. Uploading replaces the library link. Image-only models can leave this empty. A GLB alone does not identify which meshes should receive each finish.</small>
        <label htmlFor={`${controlId}-configuratorModel-upload`} className={styles.upload}><UploadCloud size={14} aria-hidden="true"/><span aria-hidden="true">{uploading === 'configuratorModel' ? 'Uploading model…' : 'Upload new 3D model'}</span><span className={styles.srOnly}>Upload 3D house GLB for {model.fields.name || model.id}</span><input id={`${controlId}-configuratorModel-upload`} type="file" accept=".glb,model/gltf-binary" disabled={editingDisabled} onChange={event => { void upload('configuratorModel',event.target.files?.[0]); event.target.value=''; }}/></label>
      </div>
      <label>Metres per model unit<input type="number" min="0.0001" max="1000" step="any" value={model.fields.configuratorScale || ""} placeholder="1" disabled={editingDisabled || Boolean(model.fields.configuratorSource)} onChange={event => setField("configuratorScale",event.target.value)}/><small>Use 1 for metres, 0.01 for centimetres, or 0.001 for millimetres. Linked models inherit their source scale.</small></label>
      {configuratorZones.map(([zone,label]) => <label key={zone}>{label} · starting finish<select value={model.fields[`finish_${zone}`] || ""} disabled={editingDisabled} onChange={event => setField(`finish_${zone}`,event.target.value)}><option value="">{model.fields.configuratorSource ? 'Inherit source finish' : 'Original model finish'}</option>{configuratorFinishes.filter(finish => finish.apps.includes(zone)).map(finish => <option key={finish.id} value={finish.id}>{finish.name}</option>)}</select></label>)}
      {!model.fields.configuratorSource && <details><summary>Map surfaces by mesh name</summary><p className={styles.note}>Use housePartKey metadata or names such as ext_wall__north. Otherwise enter exact mesh names, one per line, or assign surfaces in the preview. Furniture and glazing keep their original materials.</p>{configuratorZones.map(([zone,label]) => <label key={zone}>{label} mesh names<textarea rows={3} value={model.fields[`meshes_${zone}`] || ""} disabled={editingDisabled} onChange={event => setField(`meshes_${zone}`,event.target.value)} /></label>)}</details>}
      <button type="button" disabled={editingDisabled || !settings} aria-expanded={previewOpen} onClick={() => setPreviewOpen(value => !value)}>{previewOpen ? 'Close draft preview' : 'Preview model and materials'}</button>
      {!settings && <p className={styles.note} role="status">No 3D model is available. This model can use an image-only page; link a model or upload a GLB later to enable Configure.</p>}
      {previewOpen && settings && <ModelSetupPreview key={`${settings.url}:${settings.scale}`} settings={settings} disabled={editingDisabled} linked={Boolean(model.fields.configuratorSource)} onMap={(name, zone) => onModelChange({ ...model, fields: { ...model.fields, ...Object.fromEntries(configuratorZones.map(([key]) => [`meshes_${key}`, [...(model.fields[`meshes_${key}`] || '').split('\n').map(value => value.trim()).filter(value => value && value !== name), ...(key === zone ? [name] : [])].join('\n')])) } })} />}
      <a href="/configurator/model-preparation.txt" target="_blank" rel="noopener noreferrer">Model preparation and admin instructions ↗</a>
      {configureAvailable && <a href={`${siteOrigin || ""}/models/signature/${encodeURIComponent(model.id)}/configure`} target="_blank" rel="noopener noreferrer">Open published configurator ↗</a>}
    </div></details>
    <details className={styles.inner}><summary>Plans, areas and prices · {plans.length}</summary><div className={styles.body}>
      {plans.map((plan,index) => <details className={styles.plan} key={plan.id}><summary>{plan.fields.name || `Plan ${index+1}`}</summary><div className={styles.body}>
        {([['name','Plan name'],['area','Internal area'],['price','Starting price'],['spaces','Spaces and features']] as const).map(([key,label]) => <label key={key}>{label}<input value={plan.fields[key] || ""} disabled={editingDisabled} onChange={event => updatePlan(plan.id,key,event.target.value)} /></label>)}
        <div className={styles.row}><button type="button" disabled={editingDisabled || index === 0} onClick={() => { const next=[...plans]; [next[index-1],next[index]]=[next[index],next[index-1]]; onPlansChange(next); }}><ArrowUp size={14}/> Up</button><button type="button" disabled={editingDisabled || index === plans.length-1} onClick={() => { const next=[...plans]; [next[index+1],next[index]]=[next[index],next[index+1]]; onPlansChange(next); }}><ArrowDown size={14}/> Down</button><button type="button" disabled={editingDisabled || plans.length === 1} onClick={() => onPlansChange(plans.filter(item => item.id !== plan.id))}><Trash2 size={14}/> Remove plan</button></div>
      </div></details>)}
      <button type="button" disabled={editingDisabled || plans.length >= 20} onClick={addPlan}><Plus size={14}/> Add plan to {model.fields.name || model.id}</button>
    </div></details>
    </>}
  </div>;
}
