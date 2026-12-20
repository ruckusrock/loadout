import type { Metadata } from "next";
import { Archivo, Inter_Tight } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });
const inter = Inter_Tight({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Loadout: the AI that splits work fairly",
  description:
    "Loadout breaks projects into tasks, matches them to the right people by skill and free time, and flags overload before it happens.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} ${inter.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
