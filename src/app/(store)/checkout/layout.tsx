import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Finalizar Compra",
  description: "Checkout seguro de Mirta Cosmética.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
