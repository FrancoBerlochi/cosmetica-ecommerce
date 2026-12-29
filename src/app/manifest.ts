import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mirta Cosmética — Lencería de Autor & Skin Care",
    short_name: "Mirta Cosmética",
    description:
      "Lencería de diseño con empaque 100% discreto y Skin Care dermatológico consciente. Envíos a toda Argentina por Correo Argentino.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFF9FB",
    theme_color: "#F4B8C8",
    lang: "es-AR",
    icons: [
      {
        src: "/icon",
        sizes: "32x32",
        type: "image/png",
      },
    ],
  };
}
