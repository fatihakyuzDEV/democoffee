import type { Metadata, Viewport } from "next";
import Shell from "@/components/shell";
import "./globals.css";

export const metadata: Metadata = { title: "DemoCoffee", description: "Dört dükkânlık kahve demosu" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#fffaf4" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
