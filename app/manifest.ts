import type { MetadataRoute } from "next";

/** For "Add to Home Screen": the app opens full screen with the school's mark as its icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Radiant Soul School of Yoga",
    short_name: "Radiant Soul",
    description: "Training, hours and community for Radiant Soul students.",
    start_url: "/app",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#4f6c75",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
