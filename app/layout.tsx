import LiquidDefs from "@/components/LiquidDefs";
import type { Metadata, Viewport } from "next";
import { Archivo, Inter_Tight } from "next/font/google";
import "./globals.css";
import { DialogHost } from "@/components/Dialog";
import { PrivacyBar } from "@/components/PrivacyBar";
import { GlobalThemeToggle } from "@/components/GlobalThemeToggle";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });
const inter = Inter_Tight({ subsets: ["latin"], variable: "--font-inter" });

export const viewport: Viewport = { themeColor: "#e4137b" };

export const metadata: Metadata = {
  title: "Loadout: the AI that splits work fairly",
  description:
    "Loadout breaks projects into tasks, matches them to the right people by skill and free time, and flags overload before it happens.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} ${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('loadout-home-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}" }} />
      </head>
      <body className="min-h-full">
        <a href="#main" className="sr-only z-[100] rounded-full bg-ink px-4 py-2 font-bold text-cream focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
          Skip to content
        </a>
        <LiquidDefs />
        <div id="main">{children}</div>
        <GlobalThemeToggle />
        <PrivacyBar />
        <DialogHost />
      </body>
    </html>
  );
}
