# Black configurator background and sample prices — corrected 30 November 2026

The owner explicitly requested and authorized configurator changes, checks and deployment. This supersedes earlier configurator freezes for this scope.

The owner clarified on 30 November that only the background should be black. The earlier black house shader and desaturated material samples were rejected and removed. The customer viewer uses the original house materials, lighting and finish colours, with the existing black studio background/floor and dark panel backgrounds. Material thumbnails and PDF samples retain their original colours. Geometry, mappings, texture relief, glazing, orbit and camera presets are unchanged. Day/night controls remain removed. A single hide/show finishes action sits beside the camera views; hiding retains selections.

Missing finish prices now receive illustrative whole-INR adjustments per component: roof starts at ₹45,000, exterior wall ₹35,000, floor ₹25,000, ceiling ₹18,000 and interior wall ₹22,000. Each finish adds ₹1,500 times its register position minus one to that component starting amount. These are demonstration amounts requested by the owner, not approved commercial prices. The viewer and selection PDF disclose this. Existing catalogue/plan base amounts are used; a house without a numeric base uses a clearly illustrative ₹25,00,000. Selecting a finish replaces the previous adjustment for that component; repeated clicks do not accumulate. Different components add independently.

Published admin schedules override every illustrative fallback, including zero (included) and explicit blank (on request). Material availability remains controlled by the existing per-house assignments. No stored content or live CMS data is written. Admin durability remains deferred as previously agreed. No new component/library/assets were introduced; UI retains the documented 21st.dev controls and SubtleAction adaptations.

Release destination is the existing CodeAcc2007 Render Free review service, `okno-homes-finishing-review-fk6g`, branch `codex/finishing-2026-11-24`. Unfinished Hospitality changes are preserved in the other working checkout and excluded here. External harness OKNO-088 records source identities, tests and deployment/browser evidence. Desktop Chromium responsive checks do not certify physical phones.


## Functional typography — 30 November 2026

Owner OKNO-089 requests a sans face for material names, controls and the Download PDF action, with clearer hierarchy/alignment. The viewer now reuses the existing self-hosted Manrope used by public buttons. The house title retains its brand face; material/category labels, finish prices, total, supporting copy and export action use the scoped UI face. Card copy/prices align within each row, panel headings share list insets, and the export label/dot align vertically. Existing full-colour materials, black backgrounds, pricing and controls remain intact. No new font or shared-site typography change is introduced. This concerns the download button; the PDF document layout is unchanged.


## Black ground and localized halo — 30 November 2026

Owner OKNO-090 requests black ground with a small soft halo at the house base. The customer viewer uses an unlit black ground so studio lighting cannot turn the entire floor gray. A low-opacity neutral gradient lies on the ground and scales to each house footprint with a one-metre fade margin. It adds no house light or material tint. Original house materials, lighting, Manrope controls and pricing remain unchanged; admin mapping retains its existing floor. The halo is generated locally as a small canvas texture and disposed with the scene, with no new external image or asset.
