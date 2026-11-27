import type { Metadata } from "next";
import { Suspense } from "react";
import ShopSphere from "@/components/ShopSphere";
import "./globals.css";
export const metadata: Metadata = {
  title: "ShopSphere — Temukan hal baik, setiap hari.",
  description:
    "Belanja pilihan dari berbagai toko lokal. Satu keranjang, banyak kemungkinan.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <Suspense>
          <ShopSphere />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
