import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Seguimiento de Pedido Correo Argentino",
  description:
    "Consultá el estado en vivo de tu compra en Mirta Cosmética y accedé al seguimiento oficial Track & Trace de Correo Argentino.",
  alternates: {
    canonical: "/seguimiento",
  },
};

export default function SeguimientoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
