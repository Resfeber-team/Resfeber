import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Resfeber · 친구와 함께 만드는 여행 지도",
    short_name: "Resfeber",
    description: "친구와 함께 만드는 여행 지도",
    start_url: "/trips",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F5F3FF",
    theme_color: "#3730A3",
    lang: "ko",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
