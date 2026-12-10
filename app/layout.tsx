import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Martian_Mono } from "next/font/google";
import "./globals.css";

const instrument = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });
const martian = Martian_Mono({ variable: "--font-martian", subsets: ["latin"], axes: ["wdth"] });

export const viewport: Viewport = { themeColor: "#0f120e" };

export const metadata: Metadata = {
  metadataBase: new URL("https://colador-rls.vercel.app"),
  title: "Colador — atacá tu Supabase como otro usuario",
  description:
    "El Advisor te dice si la puerta tiene cerradura. Colador prueba con la llave de otro.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${instrument.variable} ${martian.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
