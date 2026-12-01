import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import { ElderlyModeProvider } from "@/context/ElderlyModeContext";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800", "900"],
  variable: "--font-nunito",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RT 27 Perumahan Shojiland",
  description:
    "Aplikasi manajemen warga, iuran transparan, surat pengantar, dan keamanan RT 27 Perumahan Shojiland.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/images/brand/icon-192.png",
    apple: "/images/brand/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#CE1F26",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={nunito.variable}>
      <body className="antialiased selection:bg-[#FDECEC] selection:text-[#CE1F26]">
        <ElderlyModeProvider>{children}</ElderlyModeProvider>
      </body>
    </html>
  );
}
