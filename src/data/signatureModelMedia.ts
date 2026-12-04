export type SignatureModelMedia = {
  poster: string;
  gridImage?: string;
  posterAlt: string;
  mediaMode: "video" | "image";
  orbitFilm?: string;
  detailFilm?: string;
  gallery?: { id: string; label: string; image: string; alt: string }[];
};

// Accepted existing film posters; new static plates are traced in docs/model-collection.md.
export const signatureModelMedia: Record<string, SignatureModelMedia> = {
  forza: {"poster": "/models/forza/orbit-keyframes-invisible-glow-1080p/forza-invisible-a00.png", "posterAlt": "Forza modular home in the Signature collection", "mediaMode": "video", "orbitFilm": "/models/forza/video/forza-360-scroll-648p-24fps-fluid.mp4", "detailFilm": "/models/forza/video/forza-360-scroll-1080p-24fps-smooth.mp4"},
  kray: {"poster": "/models/kray/orbit-keyframes-midnight-teal-1080p/kray-a00.png", "posterAlt": "Kray modular home in the Signature collection", "mediaMode": "video", "orbitFilm": "/models/kray/video/kray-360-scroll-648p-24fps-fluid.mp4", "detailFilm": "/models/kray/video/kray-360-scroll-1080p-24fps-smooth.mp4"},
  gaze: {"poster": "/models/gaze/orbit-keyframes-moonlit-cyan-1080p/gaze-a00.png", "posterAlt": "Gaze modular home in the Signature collection", "mediaMode": "video", "orbitFilm": "/models/gaze/video/gaze-360-scroll-648p-24fps-fluid.mp4", "detailFilm": "/models/gaze/video/gaze-360-scroll-1080p-24fps-smooth.mp4"},
  tengo: {"poster": "/models/tengo/blender-accurate/styled-imagen-final-1080p/tengo-a000-roof-final-1920x1080.png", "posterAlt": "Tengo modular home in the Signature collection", "mediaMode": "video", "orbitFilm": "/models/tengo/video/tengo-360-scroll-648p-24fps-fluid.mp4", "detailFilm": "/models/tengo/video/tengo-360-scroll-1080p-24fps-smooth.mp4"},
  trib: {"poster": "/models/trib/orbit-keyframes-smoked-amber-clean-geometry-v2-1080p/trib-a00.png", "posterAlt": "Trib modular home in the Signature collection", "mediaMode": "video", "orbitFilm": "/models/trib/video/trib-360-scroll-648p-24fps-fluid.mp4", "detailFilm": "/models/trib/video/trib-360-scroll-1080p-24fps-smooth.mp4"},
  octapod: {"poster": "/models/octapod/orbit-keyframes-muted-aubergine-geometry-v2-1080p/octapod-a00.png", "posterAlt": "Octapod modular home in the Signature collection", "mediaMode": "video", "orbitFilm": "/models/octapod/video/octapod-360-scroll-648p-24fps-fluid.mp4", "detailFilm": "/models/octapod/video/octapod-360-scroll-1080p-24fps-smooth.mp4"},
  tish: {"poster":"/models/collection/tish.webp","posterAlt":"Tish modular home exterior, based on the original OKNO model reference","mediaMode":"image","gallery":[{"id":"tish-exterior","label":"Exterior","image":"/models/collection/tish-original.webp","alt":"Original OKNO Tish exterior reference"},{"id":"tish-kitchen","label":"Kitchen","image":"/models/collection/tish-gallery-kitchen.webp","alt":"Original OKNO TISH kitchen render"},{"id":"tish-living","label":"Living","image":"/models/collection/tish-gallery-living.webp","alt":"Original OKNO TISH living render"},{"id":"tish-bath","label":"Bath","image":"/models/collection/tish-gallery-bath.webp","alt":"Original OKNO TISH bath render"}]},
  orgo: {"poster":"/models/collection/orgo.webp","posterAlt":"Orgo modular home exterior, based on the original OKNO model reference","mediaMode":"image","gallery":[{"id":"orgo-exterior","label":"Exterior","image":"/models/collection/orgo-original.webp","alt":"Original OKNO Orgo exterior reference"},{"id":"orgo-living","label":"Living","image":"/models/collection/orgo-gallery-living.webp","alt":"Original OKNO ORGO living render"},{"id":"orgo-kitchen","label":"Kitchen","image":"/models/collection/orgo-gallery-kitchen.webp","alt":"Original OKNO ORGO kitchen render"},{"id":"orgo-bedroom","label":"Bedroom","image":"/models/collection/orgo-gallery-bedroom.webp","alt":"Original OKNO ORGO bedroom render"}]},
  kioo: {
    poster: "/models/collection/kioo-studio-front-v2.webp",
    posterAlt: "Source-referenced Kioo studio front with a rectangular timber deck and right-side pool",
    mediaMode: "image",
    // These supplied built-project photographs show the Kioo family in use;
    // they do not certify the pool layout of the exterior concept render.
    gallery: [
      { id: "kioo-studio-front", label: "Studio front", image: "/models/collection/kioo-studio-front-v2.webp", alt: "Source-referenced Kioo front visualization on a black studio background" },
      { id: "kioo-built-interior", label: "Built interior", image: "/assets/projects/real-v1/kioo-02.webp", alt: "Built Kioo cabin interior with a timber-lined bedroom, kitchenette and full-height forest glazing" },
      { id: "kioo-built-terrace", label: "Built terrace", image: "/assets/projects/real-v1/kioo-04.webp", alt: "Built Kioo cabin with its sliding bed extended onto the forest terrace" },
      { id: "kioo-built-bedroom", label: "Built bedroom", image: "/assets/projects/real-v1/kioo-05.webp", alt: "Built Kioo timber-lined bedroom opening onto the terrace at dusk" },
    ],
  },
  krov: {"poster":"/models/collection/krov.webp","posterAlt":"Krov modular home exterior, based on the original OKNO model reference","mediaMode":"image","gallery":[{"id":"krov-exterior","label":"Exterior","image":"/models/collection/krov-original.webp","alt":"Original OKNO Krov exterior reference"},{"id":"krov-bedroom","label":"Bedroom","image":"/models/collection/krov-gallery-bedroom.webp","alt":"Original OKNO KROV bedroom render"},{"id":"krov-interior","label":"Interior","image":"/models/collection/krov-gallery-interior.webp","alt":"Original OKNO KROV interior render"},{"id":"krov-deck","label":"Deck","image":"/models/collection/krov-gallery-deck.webp","alt":"Original OKNO KROV deck render"}]},
  x2: {"poster":"/models/collection/x2.webp","posterAlt":"X2 modular home exterior, based on the original OKNO model reference","mediaMode":"image","gallery":[{"id":"x2-exterior","label":"Exterior","image":"/models/collection/x2-original.webp","alt":"Original OKNO X2 exterior reference"},{"id":"x2-front","label":"Front","image":"/models/collection/x2-gallery-front.webp","alt":"Original OKNO X2 front render"},{"id":"x2-living","label":"Living","image":"/models/collection/x2-gallery-living.webp","alt":"Original OKNO X2 living render"},{"id":"x2-layout","label":"Layout","image":"/models/collection/x2-gallery-layout.webp","alt":"Original OKNO X2 layout render"}]},
  x3: {"poster":"/models/collection/x3-angle.webp","posterAlt":"X3 three-quarter studio view based on the original OKNO exterior references","mediaMode":"image","gallery":[{"id":"x3-exterior","label":"Exterior","image":"/models/collection/x3-original.webp","alt":"Original OKNO X3 exterior reference"},{"id":"x3-setting","label":"Setting","image":"/models/collection/x3-gallery-setting.webp","alt":"Original OKNO X3 setting render"},{"id":"x3-dining","label":"Dining","image":"/models/collection/x3-gallery-dining.webp","alt":"Original OKNO X3 dining render"},{"id":"x3-bedroom","label":"Bedroom","image":"/models/collection/x3-gallery-bedroom.webp","alt":"Original OKNO X3 bedroom render"},{"id":"x3-studio-angle","label":"Studio angle","image":"/models/collection/x3-angle.webp","alt":"Source-referenced X3 three-quarter studio visualization"}]},
};
