# Kioo still imagery — 4 December 2026

The owner's latest direction restores a generated Kioo selector and hero plate, superseding the earlier original-only decision in `model-collection.md`. No new film or unseen-angle render is introduced. `signatureModelMedia.ts` uses the versioned studio image and three existing, authentic Kioo built-project photographs in Explore.

## Studio edit and source

- Edit target: `public/models/collection/kioo-original.webp`, 1280 × 721, SHA-256 `3abea455cdcca0c244c7b0a09fc57e36d16c06d6070046fb2f71400a392199a5`.
- Recorded original origin: [official OKNO Kioo image](https://cdn.prod.website-files.com/65044ac166469c85e22d873c/654692524b0754ad48c02c1e_654601f3ff3677790e15a6de_Kio.avif); existing source record `docs/21st-source/model-image-provenance.json`.
- Delivery asset: `public/models/collection/kioo-studio-front-v2.webp`, 1672 × 941, 879,988 bytes, SHA-256 `30da03e0cff20b2ffd16f96552c7dd70889f51010a5eba05e16c43a53e11e445`.
- Method: built-in `image_gen` edit using the original image as the sole architectural reference. Sharp lossless WebP encoding of the selected PNG, without resizing, cropping or further geometry editing.
- Prompt intent: retain the frontal camera, source façade proportions, bedroom at left, central glazing and far-right mirror wall; replace the forest environment with black and a subdued green halo; retain the pool and adjoining net at front-right; finish the base with a straight rectangular platform and square corners.

The original source crops the front/right deck edges. The newly visible perimeter is a generated rectangular continuation, not independently supplied construction geometry. This remains a marketing visualization. Removing tree reflections also changes the appearance of the mirror/glazing. Hidden sides, metric dimensions and all-angle accuracy are not certified. The older `kioo.webp` and conflicting `kioo-gallery-layout.webp` remain unused; neither is included in the visitor gallery.

Full prompt, source/final paths, candidate PNG and checksums are preserved outside Git in `model-collection-workspace/final-page-refinements/kioo/` (`PROMPT.txt`, `PROVENANCE.json`, `kioo-studio-front-v2-candidate.png`). Independent source-comparison and rendered acceptance are recorded by the release verifier separately.

## Authentic additional Explore photographs

Existing `src/data/realProjectMedia.json` identifies these as project `kioo`, folder `Kioo_Photos`. The original-file mapping and source checksums already exist in `docs/projects-media-manifest.json`. All delivery photographs remain unmodified at their existing paths and 3200 × 2133 resolution; no duplicate files or generated interior views are added.

| Explore label | Existing delivery asset | Supplied original | Delivery SHA-256 |
| --- | --- | --- | --- |
| Built interior | `/assets/projects/real-v1/kioo-02.webp` | `Assests/Real Projects/Kioo_Photos/Mirror House 28.jpg` | `12d141574dbd711e4b121c4fabf3f13752e758204a0b8d4a996253049dd6e030` |
| Built terrace | `/assets/projects/real-v1/kioo-04.webp` | `Assests/Real Projects/Kioo_Photos/Mirror House 26.jpg` | `e0bf8f2436b4b7497b8482fb1841065f1b73950dbe2a52ab6fc5d11410aa0592` |
| Built bedroom | `/assets/projects/real-v1/kioo-05.webp` | `Assests/Real Projects/Kioo_Photos/Mirror House 23.jpg` | `edc983f49dae70144a10d0392e44fd83c4b11eeb824e311014faca5cd966749b` |

Visual inspection confirms the timber-lined bedroom, sliding bed, forest glazing and terrace shown in the supplied Kioo project. The photographed built variant has railings and details that differ from the exterior concept render. Labels and alt text explicitly identify it as built-project imagery; these photographs do not assert that the concept pool layout or a selected floor plan is reproduced in the built variant. The incompatible open-roof layout is excluded.
