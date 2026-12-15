import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Harga Barang",
    short_name: "Harga",
    description: "Di mana paling murah hari ini? Harga barang keperluan di kedai berhampiran anda.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F3EC",
    theme_color: "#1F8A4C",
    lang: "ms",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
