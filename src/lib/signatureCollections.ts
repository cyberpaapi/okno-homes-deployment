import { gazePrototype, oknoModels, suppliedRenderModels, type OknoModel } from "@/data/models";
import { signatureModelMedia } from "@/data/signatureModelMedia";
import type { ContentItem } from "@/lib/contentCollections";

export const signatureBaseModels: OknoModel[] = ["forza", "kray", "gaze", "tengo", "trib", "octapod", "tish", "orgo", "kioo", "krov", "x2", "x3"].flatMap(slug => {
  const model = slug === "gaze" ? gazePrototype : [...oknoModels, ...suppliedRenderModels].find(item => item.slug === slug);
  return model ? [model] : [];
});

export const signatureModelDefaults: ContentItem[] = signatureBaseModels.map(model => ({
  id: model.slug,
  fields: { name: model.name, mediaMode: signatureModelMedia[model.slug]?.mediaMode ?? "image", gridVisibility: "shown", configureVisibility: "auto" },
}));

export function signaturePlanDefaults(values: Record<string, string> = {}): ContentItem[] {
  return signatureBaseModels.flatMap(model => model.variants.map((variant, index) => {
    const prefix = `models.signature.${model.slug}.variant-${index + 1}.`;
    return { id: `${model.slug}-plan-${index + 1}`, fields: {
      modelId: model.slug,
      name: values[`${prefix}name`] ?? variant.name,
      area: values[`${prefix}area`] ?? variant.areaDisplay ?? `${variant.areaSqFt.toLocaleString("en-IN")} sq ft`,
      price: values[`${prefix}price`] ?? variant.price.display,
      spaces: values[`${prefix}spaces`] ?? variant.spaces.join(" · "),
    } };
  }));
}

export function parseSignatureFeatures(raw?: string): { title: string; copy: string }[] {
  try {
    const value: unknown = JSON.parse(raw || "[]");
    return Array.isArray(value) ? value.filter((item): item is { title: string; copy: string } =>
      Boolean(item && typeof item === "object" && typeof item.title === "string" && typeof item.copy === "string")) : [];
  } catch { return []; }
}

export function parseSignatureGallery(raw?: string): { id: string; label: string; image: string; alt: string }[] {
  try {
    const value: unknown = JSON.parse(raw || "[]");
    return Array.isArray(value) ? value.filter((item): item is { id: string; label: string; image: string; alt: string } =>
      Boolean(item && typeof item === "object" && typeof item.id === "string" && typeof item.label === "string" && typeof item.image === "string" && typeof item.alt === "string")) : [];
  } catch { return []; }
}

/** Shared public/admin interpretation; explicit collection values override legacy scalar fields. */
export function resolveSignatureModelRecord(record: ContentItem, values: Record<string, string> = {}): ContentItem {
  const media = signatureModelMedia[record.id];
  const prefix = `models.signature.${record.id}.`;
  const fallback: Record<string, string> = {
    mediaMode: media?.mediaMode ?? (record.fields.orbitFilm ? "video" : "image"), gridVisibility: "shown", configureVisibility: "auto",
    poster: media?.poster ?? "", posterAlt: media?.posterAlt ?? `${record.fields.name || record.id} exterior`,
    ...(media?.gridImage ? { gridImage: media.gridImage } : {}),
    ...(media?.orbitFilm ? { orbitFilm: media.orbitFilm } : {}),
    ...(media?.detailFilm ? { detailFilm: media.detailFilm } : {}),
    ...(media?.gallery ? { gallery: JSON.stringify(media.gallery) } : {}),
  };
  for (const [field, scalar] of Object.entries({ name: "display-name", poster: "poster", posterAlt: "poster-alt", orbitFilm: "orbit-film", detailFilm: "detail-film", exploreAction: "explore-action" })) {
    if (values[prefix + scalar] !== undefined) fallback[field] = values[prefix + scalar];
  }
  const features = [1, 2, 3].map(index => ({ title: values[`${prefix}feature-${index}.title`] ?? "", copy: values[`${prefix}feature-${index}.copy`] ?? "" }));
  if (features.some(feature => feature.title || feature.copy)) fallback.features = JSON.stringify(features);
  const gallery = Array.from({ length: 50 }, (_, index) => index + 1).flatMap(index => {
    const image = values[`${prefix}gallery-${index}.image`];
    return image ? [{ id: `${record.id}-gallery-${index}`, label: values[`${prefix}gallery-${index}.label`] ?? "View", image, alt: values[`${prefix}gallery-${index}.alt`] ?? fallback.posterAlt }] : [];
  });
  if (gallery.length) fallback.gallery = JSON.stringify(gallery);
  return { ...record, fields: { ...fallback, ...record.fields } };
}
