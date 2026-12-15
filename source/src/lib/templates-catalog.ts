/**
 * Real reference templates taken from the Media-player-parts repository.
 * They are shipped as-is under /public/templates and rendered in iframes,
 * so every preview is the template's actual UI (not a re-creation).
 */

export interface TemplateDef {
  id: string;
  name: string;
  family: string;
  path: string;
  /** Local media variable is injected into `<video src>` when applied */
  kind: "video" | "music" | "gallery";
}

const cap = (s: string) => s.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const VIDLUX = [
  "aurora", "cinema", "emerald", "gaming", "glass", "minimal", "stream", "tube",
];
const CINEFRAME = [
  "alabaster-light", "broadcast-live", "cyber-hud", "island-pill", "neo-brutal",
  "obsidian-cinema", "pure-minimal", "reels-vertical", "retro-vhs", "royal-aurum",
  "studio-pro", "vision-glass",
];
const FRAME = [
  "aurora", "brutal", "cinema", "classic", "editorial", "glass", "minimal", "neon", "orbit", "sunset",
];

export const VIDEO_TEMPLATES: TemplateDef[] = [
  ...VIDLUX.map((n) => ({ id: `tpl:vidlux-${n}`, name: `Vidlux · ${cap(n)}`, family: "Vidlux", path: `/templates/video/vidlux/vidlux-${n}-player.html`, kind: "video" as const })),
  ...CINEFRAME.map((n) => ({ id: `tpl:cineframe-${n}`, name: `CineFrame · ${cap(n)}`, family: "CineFrame", path: `/templates/video/cineframe/${n}.html`, kind: "video" as const })),
  ...FRAME.map((n) => ({ id: `tpl:frame-${n}`, name: `Frame · ${cap(n)}`, family: "Frame", path: `/templates/video/frame/frame-${n}.html`, kind: "video" as const })),
];

export const MUSIC_TEMPLATE: TemplateDef = {
  id: "ref-music",
  name: "قالب المشغل المرجعي (Music Player Templates)",
  family: "Music Templates",
  path: "/templates/music/index.html",
  kind: "music",
};

export const GALLERY_TEMPLATE: TemplateDef = {
  id: "ref-gallery",
  name: "معرض الذكريات المرجعي (Memories)",
  family: "Memories Gallery",
  path: "/templates/memories/index.html",
  kind: "gallery",
};

export function findVideoTemplate(id: string): TemplateDef | undefined {
  return VIDEO_TEMPLATES.find((t) => t.id === id);
}

/**
 * Injects a real media URL into the template's <video>/<source> elements so the
 * template plays the user's own file while keeping its original UI untouched.
 */
export function injectMediaIntoTemplate(html: string, mediaUrl: string): string {
  let out = html.replace(
    /(<video\b[^>]*?\ssrc\s*=\s*["'])[^"']*(["'])/gi,
    (_m, a, b) => `${a}${mediaUrl}${b}`
  );
  out = out.replace(
    /(<source\b[^>]*?\ssrc\s*=\s*["'])[^"']*\.(mp4|webm|mov|m4v|ogv|mkv)(["'])/gi,
    (_m, a, _ext, b) => `${a}${mediaUrl}${b}`
  );
  return out;
}
