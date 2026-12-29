import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mi Cuenta y Favoritos",
  description: "Historial de pedidos y lista de deseos en Mirta Cosmética.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function CuentaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
