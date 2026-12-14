import type { MetadataRoute } from "next";

// Damit das Cockpit am iPhone als eigene App auf dem Home-Bildschirm läuft
// (Voraussetzung für Push-Hinweise auf dem iPhone).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gravaix Cockpit",
    short_name: "Cockpit",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f2f2f7",
    theme_color: "#f2f2f7",
    lang: "de",
    icons: [
      { src: "/icon-app/192", sizes: "192x192", type: "image/png" },
      { src: "/icon-app/512", sizes: "512x512", type: "image/png" },
      { src: "/icon-app/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
