import type { Metadata } from "next";
import { Anton, Inter, Permanent_Marker, VT323 } from "next/font/google";
import { GameProvider } from "@/game/game-provider";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

const anton = Anton({
  variable: "--font-anton",
  weight: "400",
  subsets: ["latin"],
});

const vt323 = VT323({
  variable: "--font-vt323",
  weight: "400",
  subsets: ["latin"],
});

const permanentMarker = Permanent_Marker({
  variable: "--font-permanent-marker",
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Main Event — Modo Carreira",
  description:
    "Crie seu lutador e decida cada ano da carreira, dos 23 aos 60 anos.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${anton.variable} ${vt323.variable} ${permanentMarker.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <GameProvider>{children}</GameProvider>
      </body>
    </html>
  );
}
