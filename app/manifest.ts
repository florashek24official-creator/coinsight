import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Coinsight — Personal Finance Intelligence",
    short_name: "Coinsight",
    description:
      "Modern personal finance management, cash flow tracking, and wealth clarity.",
    start_url: "/",
    display: "standalone",
    background_color: "#080b12",
    theme_color: "#6d5ce8",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
