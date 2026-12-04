# Signature configurator backdrop

Owner request OKNO-098, 4 December 2026: all public configurators share a static forest-green halo wall resembling the background in the Forza Signature media. Plants, ground and house geometry are excluded from the reference comparison. Optional concrete flooring was omitted; the existing black floor and contact halo remain.

`supplied/signatureBackdrop.js` draws an analytic screen-space wall inside the existing renderer. It has no camera, model-transform or time input. Its muted olive peak comes from the existing Forza still (`public/models/forza/orbit-keyframes-invisible-glow-1080p/forza-invisible-a00.png`), with soft falloff and static sub-code-value dithering. Resolution and existing exposure are read per render. Colour compensation preserves the original tone-mapping pipeline, including the direct print render.

`cabinScene.js` enables this only when mounted within the public `[data-configurator]` layout. The infinite floor fades 2–6 metres beyond the full model footprint to reveal the distant wall; its local black contact area remains opaque. Admin previews, house materials, lights, reflections, GLB assets, pricing and selections are unchanged. Existing scene traversal disposes the added geometry/material. No bitmap download, new dependency or video is introduced.

Verification uses the fixed background-only rubric: colour/tint 30, halo shape/falloff 30, dark edges/depth 15, smoothness 15, common/static during rotation 10. Acceptance requires at least 92/100 and no major defect. Desktop and phone-width browser checks include camera presets, rotation, panel visibility, an A-frame and wider model, material selection and estimate updates. The focused tests cover screen-space isolation, output-size/exposure handling, and protection of the local floor/contact footprint. Browser viewport testing does not certify physical devices.

Release and independent review evidence are kept outside the deployable tree in the bound finishing harness and `model-collection-workspace/configurator-green-halo/`.
