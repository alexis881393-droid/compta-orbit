import type { Metadata, Viewport } from "next";
import { Michroma, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { SESSION_BRIDGE } from "@/lib/session-bridge";

const michroma = Michroma({ weight: "400", subsets: ["latin"], variable: "--font-michroma", display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", display: "swap" });

export const metadata: Metadata = {
  title: { default: "L'Orbit · Compta", template: "%s · L'Orbit" },
  description: "Caisse, réservations et comptabilité de L'Orbit, rooftop & club, New Santos.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#070605" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${michroma.variable} ${grotesk.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SESSION_BRIDGE }} />
      </head>
      <body>
        {children}
        <div className="grain" aria-hidden="true" />
      </body>
    </html>
  );
}
