import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { StoreSupabaseSync } from "@/components/providers/StoreSupabaseSync";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  buildOrganizationJsonLd,
  buildWebsiteJsonLd,
  getSiteUrl,
} from "@/lib/seo";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const siteUrl = getSiteUrl();

export const viewport: Viewport = {
  themeColor: "#F4B8C8",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Mirta Cosmética | Lencería de Autor & Skin Care Consciente",
    template: "%s | Mirta Cosmética",
  },
  description:
    "Tienda oficial de Mirta Cosmética en Argentina. Lencería de diseño en puntilla y satén con empaque 100% discreto y fórmulas de Skin Care dermatológico. Envíos a todo el país por Correo Argentino.",
  keywords: [
    "Mirta Cosmética",
    "lencería de autor Argentina",
    "conjuntos de encaje",
    "skin care Argentina",
    "cosmética dermatológica",
    "sérum ácido hialurónico",
    "niacinamida",
    "envío discreto lencería",
    "Correo Argentino",
    "Mercado Pago",
  ],
  authors: [{ name: "Mirta Cosmética", url: siteUrl }],
  creator: "Mirta Cosmética",
  publisher: "Mirta Cosmética",
  category: "shopping",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "es_AR",
    url: siteUrl,
    siteName: "Mirta Cosmética",
    title: "Mirta Cosmética | Lencería de Autor & Skin Care Consciente",
    description:
      "Lencería de autor en puntilla francesa y fórmulas de Skin Care dermatológico. Envíos a toda Argentina por Correo Argentino con empaque 100% discreto.",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Mirta Cosmética — Lencería de Autor & Skin Care Consciente",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Mirta Cosmética | Lencería de Autor & Skin Care Consciente",
    description:
      "Lencería de autor con empaque 100% discreto y Skin Care consciente. Envíos a toda Argentina por Correo Argentino.",
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-AR"
      className={`${cormorant.variable} ${jakarta.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-white text-[#111111] selection:bg-[#F4B8C8]/40 selection:text-[#111111]">
        <JsonLd data={[buildOrganizationJsonLd(), buildWebsiteJsonLd()]} />
        <StoreSupabaseSync />
        {children}
        <Toaster
          position="bottom-right"
          richColors
          toastOptions={{
            style: {
              background: "#111111",
              color: "#FFFFFF",
              border: "1px solid #F4B8C8",
              borderRadius: "14px",
              fontFamily: "var(--font-sans)",
            },
          }}
        />
      </body>
    </html>
  );
}
