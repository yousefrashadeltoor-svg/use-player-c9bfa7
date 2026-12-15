import { NextResponse } from "next/server";
import { detectPlatform, type ExternalFormatOption, type ExternalMediaInfo } from "@/lib/external-media";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { url?: string };
    const rawUrl = (body.url || "").trim();
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      return NextResponse.json({ error: "Please provide a valid HTTP/HTTPS URL." }, { status: 400 });
    }

    const detected = detectPlatform(rawUrl);
    let title = rawUrl.split("/").pop()?.split("?")[0] || detected.platformName;
    let author = detected.platformName;
    let thumbnailUrl: string | null = null;
    let contentLength: number | null = null;
    let contentTypeHeader = "";
    const formats: ExternalFormatOption[] = [];
    let downloadSupported = false;
    let restrictionNote: string | undefined;

    // Official oEmbed metadata lookup (zero scraping / zero piracy)
    const oembedMap: Record<string, string> = {
      youtube: `https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`,
      vimeo: `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(rawUrl)}`,
      soundcloud: `https://soundcloud.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`,
      spotify: `https://open.spotify.com/oembed?url=${encodeURIComponent(rawUrl)}`,
    };

    const oembedUrl = oembedMap[detected.platform];
    if (oembedUrl) {
      try {
        const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(4500) });
        if (res.ok) {
          const data = (await res.json()) as {
            title?: string;
            author_name?: string;
            thumbnail_url?: string;
          };
          if (data.title) title = data.title;
          if (data.author_name) author = data.author_name;
          if (data.thumbnail_url) thumbnailUrl = data.thumbnail_url;
        }
      } catch {
        // graceful offline or blocked fallback
      }

      if (detected.platform === "youtube" && !thumbnailUrl && detected.externalId && !detected.isPlaylist) {
        thumbnailUrl = `https://i.ytimg.com/vi/${detected.externalId}/hqdefault.jpg`;
      }

      restrictionNote =
        detected.platform === "spotify"
          ? "يتطلب Spotify تشغيلًا رسميًا عبر المشغل المضمن ولا يسمح بالتحميل المباشر لملفات الصوت."
          : detected.platform === "youtube"
          ? "يعمل عبر المشغل المضمن الرسمي من YouTube مع حفظ بياناته في مكتبتك؛ التحميل المباشر محمي بموجب سياسات المنصة."
          : "متاح للتشغيل المباشر عبر المشغل الرسمي المضمن.";

      formats.push({
        id: `${detected.platform}-embed`,
        format: "Official Embed",
        type: detected.contentType === "audio" ? "audio" : "video",
        quality: "Adaptive (Platform Native)",
        downloadable: false,
        note: restrictionNote,
      });
    } else {
      // Direct URL / HLS / DASH / Document HEAD check
      try {
        const head = await fetch(rawUrl, { method: "HEAD", signal: AbortSignal.timeout(4500) });
        if (head.ok) {
          contentTypeHeader = head.headers.get("content-type") || "";
          const cl = head.headers.get("content-length");
          if (cl && !Number.isNaN(Number(cl))) contentLength = Number(cl);
        }
      } catch {
        // continue with URL metadata
      }

      if (detected.platform === "hls") {
        formats.push({
          id: "hls-adaptive",
          format: "HLS (.m3u8)",
          type: "stream",
          quality: "Adaptive Bitrate (ABR)",
          codec: "H.264 / AAC",
          sizeBytes: null,
          downloadable: false,
          directUrl: rawUrl,
          note: "بث مباشر متكيف الجودة عبر محرك HLS.js المدمج.",
        });
      } else if (detected.platform === "dash") {
        formats.push({
          id: "dash-adaptive",
          format: "MPEG-DASH (.mpd)",
          type: "stream",
          quality: "Adaptive Bitrate (ABR)",
          sizeBytes: null,
          downloadable: false,
          directUrl: rawUrl,
          note: "بث متكيف عبر محرك dash.js المدمج.",
        });
      } else {
        const ext = (rawUrl.split("?")[0].split(".").pop() || "FILE").toUpperCase();
        downloadSupported = true;
        formats.push({
          id: "direct-source",
          format: ext,
          type:
            detected.contentType === "audio"
              ? "audio"
              : detected.contentType === "image"
              ? "image"
              : detected.contentType === "document"
              ? "document"
              : "video",
          quality: contentTypeHeader ? `Original (${contentTypeHeader.split(";")[0]})` : "Original Source",
          sizeBytes: contentLength,
          downloadable: true,
          directUrl: rawUrl,
          note: contentLength ? "الحجم الفعلي من ترويسة الخادم." : "الحجم غير متاح من الخادم قبل بدء التحميل.",
        });
      }
    }

    const info: ExternalMediaInfo = {
      platform: detected.platform,
      platformName: detected.platformName,
      brandColor: detected.brandColor,
      originalUrl: rawUrl,
      contentType: detected.contentType,
      title: decodeURIComponent(title),
      author,
      thumbnailUrl,
      embedUrl: detected.embedUrl,
      streamUrl: detected.embedUrl ? null : rawUrl,
      externalId: detected.externalId,
      isPlaylist: detected.isPlaylist,
      downloadSupported,
      restrictionNote,
      formats,
    };

    return NextResponse.json({ ok: true, info });
  } catch (e) {
    console.error("POST /api/external/resolve error:", e);
    return NextResponse.json({ error: "Failed to resolve URL" }, { status: 500 });
  }
}
