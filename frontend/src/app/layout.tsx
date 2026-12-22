import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Zellpro by Boomspace — Commerce Infrastructure for Growing Brands",
  description:
    "Launch a customizable storefront, automate AWB dispatch with Shiprocket, Delhivery & DTDC, notify buyers from your WhatsApp Business, and bulk print labels.",
  icons: {
    icon: "/zellpro-mark.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#F7F7F4] font-sans text-[#162338] antialiased">
        {children}
      </body>
    </html>
  );
}
