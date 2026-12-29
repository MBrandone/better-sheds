import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Better Sheds",
    short_name: "Better Sheds",
    description: "Listen back to your rehearsals and comment on the moments that matter.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#05141b",
    theme_color: "#05141b",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
