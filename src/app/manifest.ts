import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RT 27 Perumahan Shojiland",
    short_name: "RT 27 Shoji",
    description:
      "Aplikasi layanan warga, iuran transparan, surat pengantar, dan keamanan RT 27 Perumahan Shojiland.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFBF7",
    theme_color: "#CE1F26",
    lang: "id",
    orientation: "portrait",
    icons: [
      {
        src: "/images/brand/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/images/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
