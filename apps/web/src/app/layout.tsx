import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NutriApp",
  description: "Gestión de consulta para nutricionistas y app para sus clientes",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
