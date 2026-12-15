export type ExternalPlatform =
  | "youtube"
  | "spotify"
  | "soundcloud"
  | "vimeo"
  | "dailymotion"
  | "twitch"
  | "tiktok"
  | "hls"
  | "dash"
  | "direct-video"
  | "direct-audio"
  | "direct-image"
  | "direct-pdf"
  | "generic";

export interface ExternalFormatOption {
  id: string;
  format: string;
  type: "video" | "audio" | "stream" | "document" | "image";
  quality: string;
  resolution?: string;
  codec?: string;
  bitrate?: string;
  sizeBytes?: number | null;
  estimated?: boolean;
  downloadable: boolean;
  directUrl?: string;
  note?: string;
}

export interface ExternalMediaInfo {
  platform: ExternalPlatform;
  platformName: string;
  brandColor: string;
  originalUrl: string;
  contentType: "video" | "audio" | "image" | "document" | "playlist" | "live";
  title: string;
  author: string;
  thumbnailUrl: string | null;
  embedUrl: string | null;
  streamUrl: string | null;
  externalId: string | null;
  isPlaylist: boolean;
  downloadSupported: boolean;
  restrictionNote?: string;
  formats: ExternalFormatOption[];
}

export function detectPlatform(rawUrl: string): {
  platform: ExternalPlatform;
  platformName: string;
  brandColor: string;
  externalId: string | null;
  isPlaylist: boolean;
  embedUrl: string | null;
  contentType: "video" | "audio" | "image" | "document" | "playlist" | "live";
} {
  let u: URL;
  try {
    u = new URL(rawUrl.trim());
  } catch {
    return {
      platform: "generic",
      platformName: "Web Link",
      brandColor: "#38bdf8",
      externalId: null,
      isPlaylist: false,
      embedUrl: null,
      contentType: "video",
    };
  }
  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  const path = u.pathname.toLowerCase();

  // YouTube
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be" || host === "music.youtube.com") {
    const listId = u.searchParams.get("list");
    let vidId = u.searchParams.get("v");
    if (host === "youtu.be") vidId = u.pathname.slice(1).split("/")[0] || null;
    if (!vidId && path.includes("/shorts/")) vidId = u.pathname.split("/shorts/")[1]?.split("/")[0] || null;
    if (!vidId && path.includes("/embed/")) vidId = u.pathname.split("/embed/")[1]?.split("/")[0] || null;
    if (!vidId && path.includes("/live/")) vidId = u.pathname.split("/live/")[1]?.split("/")[0] || null;
    const isPlaylist = Boolean(listId && !vidId);
    const embedUrl = isPlaylist
      ? `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(listId!)}`
      : vidId
      ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vidId)}?autoplay=1&rel=0`
      : null;
    return {
      platform: "youtube",
      platformName: host === "music.youtube.com" ? "YouTube Music" : "YouTube",
      brandColor: "#FF0000",
      externalId: vidId || listId,
      isPlaylist,
      embedUrl,
      contentType: isPlaylist ? "playlist" : host === "music.youtube.com" ? "audio" : path.includes("/live/") ? "live" : "video",
    };
  }

  // Spotify
  if (host === "open.spotify.com" || host === "spotify.com") {
    const m = u.pathname.match(/\/(track|album|playlist|episode|show)\/([a-zA-Z0-9]+)/);
    const kind = m?.[1] || "track";
    const id = m?.[2] || null;
    return {
      platform: "spotify",
      platformName: "Spotify",
      brandColor: "#1DB954",
      externalId: id,
      isPlaylist: kind === "playlist" || kind === "album",
      embedUrl: id ? `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0` : null,
      contentType: kind === "playlist" || kind === "album" ? "playlist" : "audio",
    };
  }

  // SoundCloud
  if (host.includes("soundcloud.com")) {
    const isSet = path.includes("/sets/");
    return {
      platform: "soundcloud",
      platformName: "SoundCloud",
      brandColor: "#FF5500",
      externalId: u.pathname,
      isPlaylist: isSet,
      embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(rawUrl)}&color=%23ff5500&auto_play=true&visual=true`,
      contentType: isSet ? "playlist" : "audio",
    };
  }

  // Vimeo
  if (host.includes("vimeo.com")) {
    const id = u.pathname.match(/\/(\d+)/)?.[1] || null;
    return {
      platform: "vimeo",
      platformName: "Vimeo",
      brandColor: "#1AB7EA",
      externalId: id,
      isPlaylist: false,
      embedUrl: id ? `https://player.vimeo.com/video/${id}?autoplay=1` : null,
      contentType: "video",
    };
  }

  // Dailymotion
  if (host.includes("dailymotion.com") || host === "dai.ly") {
    const id = host === "dai.ly" ? u.pathname.slice(1) : u.pathname.match(/\/video\/([a-zA-Z0-9]+)/)?.[1] || null;
    return {
      platform: "dailymotion",
      platformName: "Dailymotion",
      brandColor: "#0066DC",
      externalId: id,
      isPlaylist: false,
      embedUrl: id ? `https://www.dailymotion.com/embed/video/${id}?autoplay=1` : null,
      contentType: "video",
    };
  }

  // Twitch
  if (host.includes("twitch.tv")) {
    const channel = u.pathname.split("/").filter(Boolean)[0] || null;
    return {
      platform: "twitch",
      platformName: "Twitch",
      brandColor: "#9146FF",
      externalId: channel,
      isPlaylist: false,
      embedUrl: channel ? `https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&parent=${typeof window !== "undefined" ? window.location.hostname : "localhost"}` : null,
      contentType: "live",
    };
  }

  // Direct streams & files
  if (path.endsWith(".m3u8")) {
    return { platform: "hls", platformName: "HLS Live Stream", brandColor: "#38bdf8", externalId: null, isPlaylist: false, embedUrl: null, contentType: "live" };
  }
  if (path.endsWith(".mpd")) {
    return { platform: "dash", platformName: "MPEG-DASH Stream", brandColor: "#06b6d4", externalId: null, isPlaylist: false, embedUrl: null, contentType: "live" };
  }
  if (/\.(mp4|webm|mov|mkv|m4v|ogv)$/.test(path)) {
    return { platform: "direct-video", platformName: "Direct Video", brandColor: "#a855f7", externalId: null, isPlaylist: false, embedUrl: null, contentType: "video" };
  }
  if (/\.(mp3|wav|flac|ogg|m4a|aac|opus)$/.test(path)) {
    return { platform: "direct-audio", platformName: "Direct Audio", brandColor: "#10b981", externalId: null, isPlaylist: false, embedUrl: null, contentType: "audio" };
  }
  if (/\.(png|jpe?g|webp|gif|svg|avif|bmp)$/.test(path)) {
    return { platform: "direct-image", platformName: "Direct Image", brandColor: "#f59e0b", externalId: null, isPlaylist: false, embedUrl: null, contentType: "image" };
  }
  if (/\.(pdf|txt|md|csv|docx|xlsx)$/.test(path)) {
    return { platform: "direct-pdf", platformName: "Document", brandColor: "#ef4444", externalId: null, isPlaylist: false, embedUrl: null, contentType: "document" };
  }

  return {
    platform: "generic",
    platformName: host,
    brandColor: "#38bdf8",
    externalId: null,
    isPlaylist: false,
    embedUrl: null,
    contentType: "video",
  };
}
