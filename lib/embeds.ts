// Turns YouTube and Canva links into URLs that can sit in an <iframe>.
export type LessonKind = "youtube" | "canva" | "reading" | "link";

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

function parse(url: string): URL | null {
  try {
    return new URL(url.trim());
  } catch {
    return null;
  }
}

function youtubeId(u: URL): string | null {
  const host = u.hostname.replace(/^(www\.|m\.)/, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/);
      id = m ? m[1] : null;
    }
  }
  return id && YOUTUBE_ID.test(id) ? id : null;
}

export function isCanvaShortlink(url: string): boolean {
  return parse(url)?.hostname === "canva.link";
}

export function detectKind(url: string): LessonKind {
  const u = parse(url);
  if (!u) return "link";
  if (youtubeId(u)) return "youtube";
  if (u.hostname === "canva.link" || u.hostname.endsWith("canva.com")) return "canva";
  return "link";
}

export function toEmbedUrl(kind: LessonKind, url: string): string | null {
  const u = parse(url);
  if (!u) return null;
  if (kind === "youtube") {
    const id = youtubeId(u);
    return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : null;
  }
  if (kind === "canva") {
    const m = u.hostname.endsWith("canva.com") && u.pathname.match(/^\/design\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)\/view\/?$/);
    return m ? `https://www.canva.com/design/${m[1]}/${m[2]}/view?embed` : null;
  }
  return null;
}

/** The still image YouTube shows for a video, for library cards. */
export function youtubeThumbnail(url: string): string | null {
  const u = parse(url);
  const id = u ? youtubeId(u) : null;
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}
