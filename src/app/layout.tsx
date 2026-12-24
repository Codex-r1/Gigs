import type { Metadata, Viewport } from "next";
import { Footer, Header } from "@/components/chrome";
import { getViewer } from "@/lib/session";
import "./globals.css";

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: { default: "Jijenge: informal work in Nairobi", template: "%s | Jijenge" },
  description: "Find cleaning, building, delivery and repair work near you, and build a record that gets you hired again.",
  openGraph: { siteName: "Jijenge", type: "website" },
};
export const viewport: Viewport = { themeColor: "#fafbf6" };

export default async function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-KE">
      <body className="flex min-h-dvh flex-col">
        <Header viewer={await getViewer()} />
        <main id="main" className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
