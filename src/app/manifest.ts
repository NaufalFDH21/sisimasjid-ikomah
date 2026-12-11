import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SisiMasjid — Sistem Informasi Masjid Ikomah",
    short_name: "SisiMasjid",
    description:
      "Layanan jamaah Masjid Ikomah UIN Sunan Gunung Djati Bandung berbasis Privacy-First dan Prinsip Digital Amanah.",
    start_url: "/",
    display: "standalone",
    theme_color: "#064E3B",
    background_color: "#042F2E",
    icons: [
      {
        src: "/images/favicon.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/images/logo-icon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
