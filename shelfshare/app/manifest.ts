import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Shelfshare — your books, shareable",
    short_name: "Shelfshare",
    description: "Photograph your bookshelf, get a virtual library you can share and lend from.",
    start_url: "/library",
    display: "standalone",
    background_color: "#fbf7f0",
    theme_color: "#7d5324",
    orientation: "portrait-primary",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
