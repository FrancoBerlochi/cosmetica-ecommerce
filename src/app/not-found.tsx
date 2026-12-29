import React from "react";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Página no encontrada",
  description:
    "La página o producto que buscás no está disponible en Mirta Cosmética.",
  robots: {
    index: false,
    follow: true,
  },
};

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 bg-[#FFF9FB]">
      <div className="max-w-lg w-full text-center p-8 sm:p-12 rounded-3xl bg-white border border-[#F4B8C8] space-y-5 shadow-xs">
        <span className="inline-block px-3.5 py-1 rounded-full bg-[#FCE7F3] text-[#111111] text-xs font-bold uppercase tracking-widest">
          Error 404
        </span>
        <h1 className="font-serif-editorial text-3xl sm:text-5xl font-semibold text-[#111111]">
          No encontramos esta página
        </h1>
        <p className="text-xs sm:text-sm text-[#6B6568] leading-relaxed">
          Es posible que el producto se haya agotado o que el enlace haya
          cambiado. Podés seguir explorando nuestras colecciones de lencería y
          skin care.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/catalogo"
            className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#111111] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#292526] transition"
          >
            Explorar Catálogo
          </Link>
          <Link
            href="/"
            className="w-full sm:w-auto px-6 py-3 rounded-full bg-white border border-[#111111] text-[#111111] text-xs font-bold uppercase tracking-wider hover:bg-[#FCE7F3]/50 transition"
          >
            Volver al Inicio
          </Link>
        </div>
      </div>
    </div>
  );
}
