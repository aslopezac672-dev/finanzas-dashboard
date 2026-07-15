import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Finance Aid — Tus finanzas, claras",
  description: "Dashboard personal de finanzas: gastos, ahorro, inversión y restante.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
