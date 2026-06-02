import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aye-aye Rooms",
    short_name: "Aye-aye",
    description: "Superlatifs prives de groupe",
    start_url: "/",
    display: "standalone",
    background_color: "#fffaf1",
    theme_color: "#1d7c76",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable"
      },
      {
        src: "/brand-logo.png",
        sizes: "678x381",
        type: "image/png",
        purpose: "any"
      }
    ]
  };
}
