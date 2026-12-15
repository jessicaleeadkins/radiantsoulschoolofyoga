import { detectKind, isCanvaShortlink, toEmbedUrl } from "@/lib/embeds";

describe("toEmbedUrl", () => {
  it("turns every common YouTube link into a privacy-enhanced embed", () => {
    for (const url of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ?si=abc",
      "https://youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube.com/live/dQw4w9WgXcQ",
      "https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=30s",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
    ]) {
      expect(toEmbedUrl("youtube", url)).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0");
    }
  });

  it("turns a Canva view link into an embed link", () => {
    expect(
      toEmbedUrl("canva", "https://www.canva.com/design/DAGplWtaPAg/jbGxhUXqYDeN6ZmbvSwRlQ/view?utm_content=x&utm_source=y"),
    ).toBe("https://www.canva.com/design/DAGplWtaPAg/jbGxhUXqYDeN6ZmbvSwRlQ/view?embed");
  });

  it("returns null for links it cannot embed", () => {
    expect(toEmbedUrl("youtube", "https://vimeo.com/123")).toBeNull();
    expect(toEmbedUrl("canva", "https://www.canva.com/design/DAGplWtaPAg/edit")).toBeNull();
    expect(toEmbedUrl("canva", "not a url")).toBeNull();
    expect(toEmbedUrl("link", "https://example.com")).toBeNull();
  });
});

describe("detectKind", () => {
  it("recognises YouTube, Canva and everything else", () => {
    expect(detectKind("https://youtu.be/dQw4w9WgXcQ")).toBe("youtube");
    expect(detectKind("https://www.canva.com/design/DAG/tok/view")).toBe("canva");
    expect(detectKind("https://canva.link/abc123")).toBe("canva");
    expect(detectKind("https://docs.google.com/document/d/1")).toBe("link");
  });
});

describe("isCanvaShortlink", () => {
  it("spots canva.link addresses", () => {
    expect(isCanvaShortlink("https://canva.link/ewa1dm75f7fp9d4")).toBe(true);
    expect(isCanvaShortlink("https://www.canva.com/design/DAG/tok/view")).toBe(false);
  });
});

describe("youtubeThumbnail", () => {
  it("gives the video's still for a youtu.be or watch link", async () => {
    const { youtubeThumbnail } = await import("@/lib/embeds");
    expect(youtubeThumbnail("https://youtu.be/Oh0iPuT5uEI")).toBe("https://i.ytimg.com/vi/Oh0iPuT5uEI/hqdefault.jpg");
    expect(youtubeThumbnail("https://www.youtube.com/watch?v=Oh0iPuT5uEI")).toBe("https://i.ytimg.com/vi/Oh0iPuT5uEI/hqdefault.jpg");
  });
  it("is null for anything else", async () => {
    const { youtubeThumbnail } = await import("@/lib/embeds");
    expect(youtubeThumbnail("https://vimeo.com/1")).toBeNull();
  });
});
