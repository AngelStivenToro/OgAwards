import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AwardsProvider } from "@/components/awards-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "OG Awards — Gala de Premiación entre Amigos",
  description:
    "Premiación interactiva de eventos, momentos, chistes y leyendas entre amigos con pantalla de gala y votación en vivo tipo Kahoot.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-background text-foreground selection:bg-gold/30"
      >
        <AwardsProvider>{children}</AwardsProvider>
      </body>
    </html>
  );
}
