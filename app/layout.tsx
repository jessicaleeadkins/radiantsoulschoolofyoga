import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Radiant Soul School of Yoga",
  description: "Training, hours and community for Radiant Soul students.",
};

// viewportFit "cover" lets the bottom tab bar sit above the iPhone home indicator using the safe-area insets.
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#4f6c75", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={poppins.variable}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
