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
  tish: {"poster": "/models/collection/tish.webp", "posterAlt": "Tish modular home exterior, based on the original OKNO model reference", "mediaMode": "image", "gallery": [{"id": "tish-exterior", "label": "Exterior", "image": "/models/collection/tish-original.webp", "alt": "Original OKNO Tish exterior reference"}]},
  orgo: {"poster": "/models/collection/orgo.webp", "posterAlt": "Orgo modular home exterior, based on the original OKNO model reference", "mediaMode": "image", "gallery": [{"id": "orgo-exterior", "label": "Exterior", "image": "/models/collection/orgo-original.webp", "alt": "Original OKNO Orgo exterior reference"}]},
  kioo: {"poster": "/models/collection/kioo.webp", "posterAlt": "Kioo modular home exterior, based on the original OKNO model reference", "mediaMode": "image", "gallery": [{"id": "kioo-exterior", "label": "Exterior", "image": "/models/collection/kioo-original.webp", "alt": "Original OKNO Kioo exterior reference"}]},
  krov: {"poster": "/models/collection/krov.webp", "posterAlt": "Krov modular home exterior, based on the original OKNO model reference", "mediaMode": "image", "gallery": [{"id": "krov-exterior", "label": "Exterior", "image": "/models/collection/krov-original.webp", "alt": "Original OKNO Krov exterior reference"}]},
  x2: {"poster": "/models/collection/x2.webp", "posterAlt": "X2 modular home exterior, based on the original OKNO model reference", "mediaMode": "image", "gallery": [{"id": "x2-exterior", "label": "Exterior", "image": "/models/collection/x2-original.webp", "alt": "Original OKNO X2 exterior reference"}]},
  x3: {"poster": "/models/collection/x3.webp", "posterAlt": "X3 modular home exterior, based on the original OKNO model reference", "mediaMode": "image", "gallery": [{"id": "x3-exterior", "label": "Exterior", "image": "/models/collection/x3-original.webp", "alt": "Original OKNO X3 exterior reference"}]},
};
